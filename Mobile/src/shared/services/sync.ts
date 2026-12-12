import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';
import { wellbeing, buildRules, type NativeStrings } from '../../../modules/timo-wellbeing';
import { api } from '../api/api';
import { env } from '../config/env';
import { addDays, localInstant, toLocalDate } from '../domain/dates';
import i18n, { applyLanguage } from '../i18n';
import { flushOutbox } from '../offline/flush';
import { showMissedAlarms } from '../notifications/alarms';
import { planNotifications, planTexts } from '../notifications/planner';
import { applyPlan, cancelAll } from '../notifications/scheduler';
import { dataActions, emptySnapshot, selectView } from '../store/data';
import { store } from '../store/store';
import { newId, timezone } from './device';

let syncing: Promise<boolean> | null = null;
export type NetworkStatus = 'offline' | 'internet-only' | 'backend-reachable' | 'sync-pending' | 'syncing' | 'sync-failed';
export let networkStatus: NetworkStatus = 'sync-pending';
const networkListeners = new Set<(status: NetworkStatus) => void>();
export const getNetworkStatus = () => networkStatus;
export const onNetworkStatus = (listener: (status: NetworkStatus) => void) => {
  networkListeners.add(listener);
  listener(networkStatus);
  return () => void networkListeners.delete(listener);
};
const setNetworkStatus = (status: NetworkStatus) => {
  if (networkStatus === status) return;
  networkStatus = status;
  networkListeners.forEach((listener) => listener(status));
};

function enqueue(op: Parameters<typeof dataActions.enqueued>[0]['op']) {
  store.dispatch(dataActions.enqueued({ key: newId(), op }));
}

function enqueueUsage(deviceId: string, records: object[]) {
  const today = toLocalDate(new Date());
  store.dispatch(dataActions.enqueued({ key: `usage:${deviceId}:${today}`, op: { type: 'usage.upload', deviceId, records } }));
}

async function uploadUsage(deviceId: string) {
  if (!wellbeing.canReadUsage) return;
  const capabilities = await wellbeing.getCapabilities();
  if (!capabilities.usageAccess) return;
  const apps = new Map((await wellbeing.getInstalledApps()).map((a) => [a.packageName, a.label]));
  const today = toLocalDate(new Date());
  const records: object[] = [];
  for (const date of [addDays(today, -1), today]) {
    const usage = await wellbeing.getUsage(localInstant(date, '00:00').getTime(), localInstant(addDays(date, 1), '00:00').getTime());
    for (const u of usage) {
      if (u.totalMs < 1000) continue;
      records.push({
        appIdentifier: u.packageName,
        appName: (apps.get(u.packageName) ?? u.packageName).slice(0, 120),
        localDate: date,
        durationSec: Math.round(u.totalMs / 1000),
        launchCount: u.launches,
      });
    }
  }
  if (records.length) {
    enqueueUsage(deviceId, records);
    await store.dispatch(flushOutbox());
  }
}

/**
 * What a child's phone tells the parent: whether rules can be enforced, and, only while
 * connected, which apps are installed.
 */
export async function reportToParent(deviceId: string) {
  const { user } = store.getState().session;
  if (user?.role !== 'CHILD' || !wellbeing.isAvailable) return;
  // A parent's rules switch enforcement on; the child cannot leave it off.
  if (selectView(store.getState()).restrictions?.length) await wellbeing.setMonitoring(true);
  const request = store.dispatch(api.endpoints.pairingStatus.initiate(undefined, { forceRefetch: true }));
  const pairing = await request.unwrap().finally(() => request.unsubscribe());
  if (pairing.status !== 'CONNECTED') return;
  await store.dispatch(api.endpoints.reconnectChildDevice.initiate()).unwrap();
  // From now on the phone checks in by itself, so the parent hears when it goes offline.
  if (wellbeing.canReadUsage && (await wellbeing.heartbeatDevice()) !== deviceId) {
    const { token } = await store.dispatch(api.endpoints.heartbeatToken.initiate(deviceId)).unwrap();
    await wellbeing.setHeartbeat(`${env.apiUrl}/devices/heartbeat`, deviceId, token);
  }
  const capabilities = await wellbeing.getCapabilities();
  await store.dispatch(api.endpoints.updateDevice.initiate({ id: deviceId, capabilities: { ...capabilities } })).unwrap();
  if (!wellbeing.canReadUsage) return;
  const apps = (await wellbeing.getInstalledApps()).slice(0, 500).map((app) => ({
    appIdentifier: app.packageName,
    displayName: (app.label || app.packageName).slice(0, 120),
    isSystem: app.isSystem,
    ...(app.category ? { category: app.category } : {}),
  }));
  await store.dispatch(api.endpoints.reportChildApps.initiate({ apps })).unwrap();
}

/**
 * Every signed-in phone checks in by itself, and the server's reply carries the messages that
 * push could not deliver. Without Google services (some Huawei phones) FCM never arrives, so this
 * is what turns each message into a notification there.
 */
export async function checkInForMessages(deviceId: string) {
  if (!wellbeing.isAvailable || (await wellbeing.heartbeatDevice()) === deviceId) return;
  const { token } = await store.dispatch(api.endpoints.heartbeatToken.initiate(deviceId)).unwrap();
  await wellbeing.setHeartbeat(`${env.apiUrl}/devices/heartbeat`, deviceId, token);
}

/**
 * Push local changes, pull the configuration if its version moved, report back.
 * Safe to call at any time; offline it simply resolves false.
 */
export function runSync(): Promise<boolean> {
  syncing ??= (async () => {
    setNetworkStatus('syncing');
    const { status, deviceId } = store.getState().session;
    if (status !== 'signedIn') {
      setNetworkStatus('offline');
      return false;
    }
    try {
      for (const exception of await wellbeing.drainExceptions()) {
        // Parent rules are enforced locally. Their temporary passes must stay
        // local too: app-limit exceptions belong to a different server table.
        if (exception.limitId.startsWith('parent:')) continue;
        const { limitId, ...rest } = exception;
        enqueue({ type: 'limit.exception', limitId, exception: rest });
      }
      await store.dispatch(flushOutbox());

      const request = store.dispatch(api.endpoints.snapshot.initiate(store.getState().data.version, { forceRefetch: true }));
      const snapshot = await request.unwrap().finally(() => request.unsubscribe());
      store.dispatch(dataActions.pulled({ version: snapshot.version, data: snapshot.changed ? snapshot.data : undefined }));

      // The server computes "today" in this zone; follow the device when it travels.
      if (selectView(store.getState()).settings.timezone !== timezone()) {
        enqueue({ type: 'settings.update', patch: { timezone: timezone() } });
        await store.dispatch(flushOutbox());
      }
      if (deviceId) {
        await store.dispatch(api.endpoints.acknowledge.initiate({ deviceId, version: snapshot.version })).unwrap();
        await uploadUsage(deviceId);
        // Best effort: the parent's view must not make the child's own sync fail.
        await reportToParent(deviceId).catch((error) => console.warn('Report to parent failed:', error?.message ?? error));
        await checkInForMessages(deviceId).catch((error) => console.warn('Message check-in failed:', error?.message ?? error));
        await showMissedAlarms(selectView(store.getState()).alarms ?? []).catch((error) => console.warn('Alarm failed:', error?.message ?? error));
      }
      store.dispatch(api.util.invalidateTags(['Server']));
      setNetworkStatus(store.getState().data.outbox.length ? 'sync-pending' : 'backend-reachable');
      return true;
    } catch {
      setNetworkStatus('sync-failed');
      return false;
    }
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

function nativeStrings(): NativeStrings {
  const keys: (keyof NativeStrings)[] = [
    'blockedTitle', 'limitBody', 'scheduleBody', 'focusBody', 'goHome', 'allowMore',
    'warningTitle', 'warningBody', 'reachedTitle', 'monitorTitle', 'monitorBody', 'wholePhone',
    'lockTitle', 'lockBody', 'lockUnlock', 'lockCall',
  ];
  // Placeholders such as {name} are filled natively.
  return Object.fromEntries(keys.map((k) => [k, i18n.t(`common:native.${k}`)])) as unknown as NativeStrings;
}

/** Re-plans local alarms and device rules from the current view. Works offline. */
export async function applyLocally() {
  const state = store.getState();
  if (state.session.status !== 'signedIn') {
    await cancelAll();
    // Nothing of the previous account may keep blocking apps.
    await wellbeing.setRules(buildRules(emptySnapshot, null, nativeStrings()));
    await wellbeing.setHeartbeat('', '', '');
    await wellbeing.setMonitoringSilently(false);
    return;
  }
  const view = selectView(state);
  // Before the first pull the settings are only defaults, unless the user just chose a language.
  const chosen = state.data.outbox.some((e) => e.op.type === 'settings.update' && e.op.patch.language);
  // A closed app woken in the background must not try to reload itself.
  const canReload = AppState.currentState !== 'background';
  if (state.data.syncedAt !== null || chosen) await applyLanguage(view.settings.language, canReload);
  // Reminders come first: a monitoring problem must never leave them unscheduled.
  await applyPlan(planNotifications(view, state.data.snoozes, planTexts((key) => i18n.t(key))), view.settings);
  // New Android installs begin with app protection on. After the person uses
  // the switch, the native preference is respected instead of being reset.
  const capabilities = await wellbeing.getCapabilities();
  if (wellbeing.canReadUsage && !capabilities.monitoringConfigured) await wellbeing.setMonitoring(true);
  await wellbeing.setRules(buildRules(view, state.data.focus, nativeStrings()));
  if (view.restrictions?.length) await wellbeing.setMonitoring(true);
}

let timer: ReturnType<typeof setTimeout> | undefined;
let applying = Promise.resolve();

const scheduleApply = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    applying = applying.then(applyLocally).catch((error) => console.warn('Scheduling failed:', error.message));
  }, 400);
};

/** Wires synchronisation to launch, sign in, reconnect, foreground and data changes. */
export function startSyncEffects(): () => void {
  let last = store.getState();
  let periodic: ReturnType<typeof setInterval> | undefined;
  const unsubscribe = store.subscribe(() => {
    const next = store.getState();
    const signedIn = next.session.status === 'signedIn' && last.session.status !== 'signedIn';
    const changed =
      next.session.status !== last.session.status ||
      next.data.snapshot !== last.data.snapshot ||
      next.data.outbox !== last.data.outbox ||
      next.data.focus !== last.data.focus ||
      next.data.snoozes !== last.data.snoozes;
    last = next;
    if (signedIn) void runSync();
    if (changed) scheduleApply();
  });
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void runSync();
      scheduleApply();
    }
  });
  let online = true;
  const net = NetInfo.addEventListener((state) => {
    const now = state.isConnected !== false;
    setNetworkStatus(now ? 'sync-pending' : 'offline');
    if (now && !online) void runSync();
    online = now;
  });
  periodic = setInterval(() => {
    if (AppState.currentState === 'active') void runSync();
  }, 30_000);
  void runSync();
  scheduleApply();
  return () => {
    unsubscribe();
    appState.remove();
    net();
    if (periodic) clearInterval(periodic);
    clearTimeout(timer);
  };
}
