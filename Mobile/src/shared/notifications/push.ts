import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';
import { api } from '../api/api';
import { liveNudge } from '../live/watch';
import { checkRequest } from '../live/childShare';
import { applyLocally, runSync } from '../services/sync';
import { dataActions, selectView } from '../store/data';
import { restoreStore, store } from '../store/store';
import { confirmRing } from './alarms';
import { ACTION_DONE, ACTION_SNOOZE } from './scheduler';
import { newId } from '../services/device';
import { flushOutbox } from '../offline/flush';
import type { Op } from '../offline/ops';
import { toLocalDate } from '../domain/dates';
import * as Speech from 'expo-speech';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { env } from '../config/env';
import { wellbeing } from '../../../modules/timo-wellbeing';

const PUSH_TASK = 'timo.push';
const PENDING_REMOVAL_KEY = 'timo.pendingRemovalAuthorization';
const removalTokensInFlight = new Set<string>();

async function showRemovalPrompt(token: string) {
  await SecureStore.setItemAsync(PENDING_REMOVAL_KEY, token);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Removal authorized',
      body: 'Your parent authorized app removal. Tap to continue.',
      data: { type: 'UNINSTALL_AUTH_PROMPT' },
    },
    trigger: null,
  });
}

async function consumeRemovalAuthorization(token: string) {
  if (!token || removalTokensInFlight.has(token)) return;
  removalTokensInFlight.add(token);
  try {
    if (store.getState().session.user?.role !== 'CHILD') return;
    await store.dispatch(api.endpoints.consumeRemovalAuthorization.initiate(token)).unwrap();
    await SecureStore.deleteItemAsync(PENDING_REMOVAL_KEY);
    await wellbeing.requestAuthorizedRemoval();
  } catch (error) {
    console.warn('Parent-authorized removal could not start:', (error as Error).message);
  } finally {
    removalTokensInFlight.delete(token);
  }
}

function notificationData(payload: Notifications.NotificationTaskPayload): Record<string, unknown> {
  if ('actionIdentifier' in payload) return payload.notification.request.content.data as Record<string, unknown>;
  const raw = payload.data as Record<string, unknown>;
  if (typeof raw.dataString === 'string') {
    try {
      return { ...raw, ...JSON.parse(raw.dataString) as Record<string, unknown> };
    } catch (error) {
      console.warn('Could not decode background notification data:', (error as Error).message);
    }
  }
  return raw;
}

// Defined at module load so Android can run it with the app closed.
TaskManager.defineTask<Notifications.NotificationTaskPayload>(PUSH_TASK, async ({ data, error }) => {
  if (error) {
    console.warn('Background notification processing failed:', error.message);
    return;
  }
  await restoreStore();
  const incoming = notificationData(data);
  const token = incoming.type === 'UNINSTALL_AUTHORIZATION' && typeof incoming.token === 'string' ? incoming.token : null;
  if (token && AppState.currentState !== 'active' && store.getState().session.user?.role === 'CHILD') {
    await showRemovalPrompt(token);
  }
  await runSync();
  // No screen is mounted to react to the new data, so alarms and rules are applied here.
  await applyLocally();
  // A live request is not part of the normal sync snapshot. Check it here as
  // well, so a child who has backgrounded Timo still receives the request.
  await checkRequest();
});

/**
 * Registers the native FCM / APNs token. Without push credentials in the build this
 * fails; local alarms are unaffected and sync still runs on launch and periodically.
 */
export async function registerForPush(): Promise<boolean> {
  const { deviceId } = store.getState().session;
  if (!deviceId) return false;
  try {
    const { data } = await Notifications.getDevicePushTokenAsync();
    await store.dispatch(api.endpoints.updateDevice.initiate({ id: deviceId, pushToken: String(data) })).unwrap();
    await Notifications.registerTaskAsync(PUSH_TASK);
    return true;
  } catch (error) {
    console.warn('Push registration unavailable:', (error as Error).message);
    return false;
  }
}

const commit = (op: Op) => {
  store.dispatch(dataActions.enqueued({ key: newId(), op }));
  void store.dispatch(flushOutbox());
};

const handled = new Set<string>();

/** Handles the "snooze" and "done" buttons on a reminder, once per tap. */
export function handleResponse(response: Notifications.NotificationResponse) {
  const { content, identifier } = response.notification.request;
  const tap = `${identifier}:${response.actionIdentifier}:${response.notification.date}`;
  if (handled.has(tap)) return;
  handled.add(tap);
  const data = content.data as { key?: string; type?: string; sourceId?: string; reminderId?: string };
  if (data.type === 'UNINSTALL_AUTH_PROMPT') {
    void SecureStore.getItemAsync(PENDING_REMOVAL_KEY).then((token) => {
      if (token) return consumeRemovalAuthorization(token);
    });
    return;
  }
  if (!data.key || !data.sourceId) return;
  if (data.type === 'ALARM') return void confirmRing(data.key);
  const date = data.key.split(':')[2] ?? toLocalDate(new Date());
  const view = selectView(store.getState());

  if (response.actionIdentifier === ACTION_SNOOZE) {
    const minutes = view.settings.snoozeMinutes;
    const until = new Date(Date.now() + minutes * 60_000).toISOString();
    if (data.reminderId) commit({ type: 'reminder.snooze', reminderId: data.reminderId, until, minutes });
    else store.dispatch(dataActions.snoozed({ key: data.key, fireAt: until, title: content.title ?? '' }));
  } else if (response.actionIdentifier === ACTION_DONE) {
    if (data.type === 'TASK') commit({ type: 'task.complete', id: data.sourceId, date, completed: true });
    if (data.type === 'ROUTINE') commit({ type: 'item.complete', id: data.sourceId, date, completed: true });
    if (data.type === 'HABIT') {
      const habit = view.habits.find((h) => h.id === data.sourceId);
      const count = habit?.records.find((r) => r.localDate === date)?.count ?? 0;
      if (habit) commit({ type: 'habit.record', id: habit.id, date, count: count + 1 });
    }
  }
}

export function listenForNotifications() {
  // A button pressed while the app was closed arrives here rather than at the listener.
  const launch = Notifications.getLastNotificationResponse();
  if (launch) {
    handleResponse(launch);
    Notifications.clearLastNotificationResponse();
  }
  const response = Notifications.addNotificationResponseReceivedListener(handleResponse);
  const received = Notifications.addNotificationReceivedListener((notification) => {
    const data = notification.request.content.data as { type?: string; token?: string; speechText?: string; speechUrl?: string };
    if (data?.type === 'UNINSTALL_AUTHORIZATION' && typeof data.token === 'string') {
      if (store.getState().session.user?.role === 'CHILD') void showRemovalPrompt(data.token);
      return;
    }
    if (data?.speechText) {
      void (async () => {
        try {
          await setAudioModeAsync({ playsInSilentMode: true });
          if (data.speechUrl) {
            const base = env.apiUrl.replace(/\/api\/v1\/?$/, '');
            const player = createAudioPlayer(`${base}${data.speechUrl}`);
            player.play();
          } else {
            Speech.speak(data.speechText!, { language: 'en-US' });
          }
        } catch {
          Speech.speak(data.speechText!, { language: 'en-US' });
        }
      })();
    }
    if (data?.type === 'LIVE') return liveNudge();
    // News about a child, shown to their parent: refresh what the family pages hold.
    if (data?.type === 'FAMILY' || data?.type === 'FAMILY_TASK') {
      store.dispatch(api.util.invalidateTags(['Family']));
      return;
    }
    if (data?.type === 'SYNC' || data?.type === 'ANNOUNCEMENT') {
      store.dispatch(api.util.invalidateTags(['Notifications']));
      void runSync();
      return;
    }
    if (data?.type === 'ALARM') {
      void confirmRing((data as { key?: string }).key ?? '');
      void runSync();
    }
    const { deviceId } = store.getState().session;
    const { title, body, data: payload } = notification.request.content;
    if (!deviceId || !data?.type) return;
    // History across devices; best effort.
    void store.dispatch(
      api.endpoints.reportDeliveries.initiate({
        deviceId,
        items: [
          {
            type: data.type,
            title: title ?? '',
            body: body ?? '',
            dedupeKey: `${(payload as { key?: string }).key ?? data.type}:${toLocalDate(new Date())}`,
            status: 'DELIVERED',
          },
        ],
      }),
    );
  });
  return () => {
    response.remove();
    received.remove();
  };
}
