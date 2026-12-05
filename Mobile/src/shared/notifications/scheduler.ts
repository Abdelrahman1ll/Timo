import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import type { Settings } from '../api/types';
import i18n from '../i18n';
import type { Channel, PlannedNotification } from './planner';

const PLANNED = 'plan:';
const FOCUS = 'focus:end';
export const CATEGORY = 'timo.reminder';
export const ACTION_SNOOZE = 'snooze';
export const ACTION_DONE = 'done';

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    // Silent sync messages carry nothing to show.
    const show = !!(notification.request.content.title || notification.request.content.body);
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
  },
});

type Sound = Pick<Settings, 'soundEnabled' | 'vibrationEnabled'>;

/** Android channels are immutable once created, so each sound/vibration choice gets its own. */
const channelId = (channel: Channel, sound: Sound) =>
  `${channel}-s${Number(sound.soundEnabled)}v${Number(sound.vibrationEnabled)}`;

export async function ensureChannels(sound: Sound) {
  if (Platform.OS === 'android') {
    for (const channel of ['reminders', 'alarms'] as const) {
      const alarm = channel === 'alarms';
      await Notifications.setNotificationChannelAsync(channelId(channel, sound), {
        name: i18n.t(`common:channel.${channel}`),
        importance: alarm ? AndroidImportance.MAX : AndroidImportance.HIGH,
        sound: sound.soundEnabled ? 'default' : null,
        enableVibrate: sound.vibrationEnabled,
        vibrationPattern: sound.vibrationEnabled ? (alarm ? [0, 500, 300, 500, 300, 500] : [0, 250, 150, 250]) : null,
      });
    }
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: ACTION_SNOOZE, buttonTitle: i18n.t('common:snooze'), options: { opensAppToForeground: true } },
    { identifier: ACTION_DONE, buttonTitle: i18n.t('common:done'), options: { opensAppToForeground: true } },
  ]);
}

export async function notificationsAllowed(request = false): Promise<boolean> {
  let status = await Notifications.getPermissionsAsync();
  if (!status.granted && request && status.canAskAgain) status = await Notifications.requestPermissionsAsync();
  return status.granted;
}

const fingerprint = (n: PlannedNotification, channel: string) => `${n.fireAt}|${n.title}|${n.body}|${channel}`;

/**
 * Makes the pending notifications match the plan: obsolete ones are cancelled,
 * changed ones replaced, unchanged ones left alone.
 */
export async function applyPlan(plan: PlannedNotification[], sound: Sound) {
  await ensureChannels(sound);
  const allowed = await notificationsAllowed();
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const existing = new Map(
    pending
      .filter((p) => p.identifier.startsWith(PLANNED))
      .map((p) => [p.identifier, String(p.content.data?.fingerprint ?? '')]),
  );
  const wanted = new Map((allowed ? plan : []).map((n) => [PLANNED + n.key, n]));

  for (const identifier of existing.keys()) {
    if (!wanted.has(identifier)) await Notifications.cancelScheduledNotificationAsync(identifier);
  }
  for (const [identifier, item] of wanted) {
    const channel = channelId(item.channel, sound);
    const mark = fingerprint(item, channel);
    if (existing.get(identifier) === mark) continue;
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: item.title,
        body: item.body,
        sound: sound.soundEnabled ? 'default' : false,
        categoryIdentifier: CATEGORY,
        data: {
          fingerprint: mark,
          key: item.key,
          type: item.type,
          sourceId: item.sourceId,
          reminderId: item.reminderId ?? '',
        },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.fireAt, channelId: channel },
    });
  }
}

export async function scheduleFocusEnd(endsAt: number, title: string, body: string, sound: Sound) {
  await ensureChannels(sound);
  await Notifications.scheduleNotificationAsync({
    identifier: FOCUS,
    content: { title, body, sound: sound.soundEnabled ? 'default' : false, data: { type: 'FOCUS' } },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: endsAt,
      channelId: channelId('alarms', sound),
    },
  });
}

export const cancelFocusEnd = () => Notifications.cancelScheduledNotificationAsync(FOCUS);
export const cancelAll = () => Notifications.cancelAllScheduledNotificationsAsync();
