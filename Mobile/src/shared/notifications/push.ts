import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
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

const PUSH_TASK = 'timo.push';

// Defined at module load so Android can run it with the app closed.
TaskManager.defineTask(PUSH_TASK, async () => {
  await restoreStore();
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
    const data = notification.request.content.data as { type?: string };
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
