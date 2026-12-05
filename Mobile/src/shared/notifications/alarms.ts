import * as Notifications from 'expo-notifications';
import { api } from '../api/api';
import type { ChildAlarm } from '../api/types';
import { store } from '../store/store';
import { notificationsAllowed, presentNow } from './scheduler';

/** Rings already shown or confirmed by this run of the app. */
const shown = new Set<string>();
const confirmed = new Set<string>();

/** Tells the server, and so the parent, that a ring reached this phone. `key` is `alarm:<id>:<index>`. */
export async function confirmRing(key: string) {
  const [kind, id, index] = key.split(':');
  const { user, status } = store.getState().session;
  if (kind !== 'alarm' || !id || index === undefined || status !== 'signedIn' || user?.role !== 'CHILD') return;
  if (confirmed.has(key)) return;
  confirmed.add(key);
  try {
    await store.dispatch(api.endpoints.confirmAlarm.initiate({ id, send: Number(index) })).unwrap();
  } catch {
    // The next sync still lists it as unconfirmed and tries again.
    confirmed.delete(key);
  }
}

/**
 * Shows the latest ring of every alarm this phone has not confirmed, which covers a missing push
 * service and time spent offline. Nothing is confirmed while the child cannot be shown it.
 */
export async function showMissedAlarms(alarms: ChildAlarm[]) {
  const missed = alarms.filter((a) => a.sendCount > 0 && a.receivedSends < a.sendCount);
  if (!missed.length || !(await notificationsAllowed())) return;
  const onScreen = new Set((await Notifications.getPresentedNotificationsAsync()).map((n) => n.request.identifier));
  for (const alarm of missed) {
    const key = `alarm:${alarm.id}:${alarm.sendCount - 1}`;
    const identifier = `plan:${key}`;
    if (!onScreen.has(identifier) && !shown.has(key)) {
      await presentNow(identifier, { title: alarm.title, body: alarm.body, data: { type: 'ALARM', key, sourceId: alarm.id } }, 'alarms');
    }
    shown.add(key);
    await confirmRing(key);
  }
}
