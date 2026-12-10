import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { wellbeing } from '../../../modules/timo-wellbeing';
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

let lastSpoken = { text: '', at: 0 };

/** Reads a message aloud in the app's language, with the phone's own voice. */
export async function speak(text: string) {
  // The same news can arrive by push and over the open connection; it is read once.
  if (text === lastSpoken.text && Date.now() - lastSpoken.at < 15_000) return;
  lastSpoken = { text, at: Date.now() };
  try {
    if (wellbeing.canSpeak) await wellbeing.speak(text, i18n.language);
    else Speech.speak(text, { language: i18n.language === 'ar' ? 'ar' : 'en-US' });
  } catch (error) {
    console.warn('Reading aloud failed:', (error as Error).message);
  }
}

type Sound = Pick<Settings, 'soundEnabled' | 'vibrationEnabled'>;

/** Android channels are immutable once created, so each sound/vibration choice gets its own. */
const channelId = (channel: Channel, sound: Sound) =>
  `${channel}-s${Number(sound.soundEnabled)}v${Number(sound.vibrationEnabled)}`;

/** What a parent's alarm uses, matching the channel the server names. */
const LOUD: Sound = { soundEnabled: true, vibrationEnabled: true };

async function createChannel(channel: Channel, sound: Sound) {
  const alarm = channel === 'alarms';
  await Notifications.setNotificationChannelAsync(channelId(channel, sound), {
    name: i18n.t(`common:channel.${channel}`),
    importance: alarm ? AndroidImportance.MAX : AndroidImportance.HIGH,
    // Android persists a channel's sound. Set it explicitly so this never
    // degrades to a banner-only alert on devices with a quiet default channel.
    sound: sound.soundEnabled ? 'default' : null,
    enableVibrate: sound.vibrationEnabled,
    vibrationPattern: sound.vibrationEnabled ? (alarm ? [0, 500, 300, 500, 300, 500] : [0, 250, 150, 250]) : null,
  });
}

export async function ensureChannels(sound: Sound) {
  if (Platform.OS === 'android') {
    for (const channel of ['reminders', 'alarms'] as const) await createChannel(channel, sound);
    // Pushed by the server for parents and children, whatever the user's own choice is.
    for (const channel of ['reminders', 'alarms'] as const) await createChannel(channel, LOUD);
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

const fingerprint = (n: PlannedNotification, channel: string) => `${n.fireAt}|${n.title}|${n.body}|${n.speech}|${channel}`;

const spoken = (key: string, at: number, text: string, alarm: boolean) => ({ key, at, text, language: i18n.language, alarm });

/** A phone that cannot speak while closed reads the text when the open app receives the notification. */
const speechData = (text: string) => (wellbeing.canSpeak ? {} : { speechText: text });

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
    const used = item.urgent ? LOUD : sound;
    const channel = channelId(item.channel, used);
    const mark = fingerprint(item, channel);
    if (existing.get(identifier) === mark) continue;
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: item.title,
        body: item.body,
        sound: used.soundEnabled ? 'default' : false,
        // Snooze and done belong to the user's own reminders.
        ...(item.urgent ? {} : { categoryIdentifier: CATEGORY }),
        data: {
          fingerprint: mark,
          key: item.key,
          type: item.type,
          sourceId: item.sourceId,
          reminderId: item.reminderId ?? '',
          ...(used.soundEnabled ? speechData(item.speech) : {}),
        },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.fireAt, channelId: channel },
    });
  }
  await wellbeing.setSpeechSchedule(
    'plan',
    [...wanted.values()]
      .filter((item) => item.urgent || sound.soundEnabled)
      .map((item) => spoken(item.key, item.fireAt, item.speech, item.channel === 'alarms')),
  );
}

/** Shows a message from the server at once, under the identifier a push of it would use. */
export async function presentNow(
  identifier: string,
  content: { title: string; body: string; data: Record<string, string> },
  channel: Channel,
) {
  if (Platform.OS === 'android') await createChannel(channel, LOUD);
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { ...content, sound: 'default' },
    trigger: Platform.OS === 'android' ? { channelId: channelId(channel, LOUD) } : null,
  });
}

export async function scheduleFocusEnd(endsAt: number, title: string, body: string, sound: Sound) {
  await ensureChannels(sound);
  await Notifications.scheduleNotificationAsync({
    identifier: FOCUS,
    content: {
      title,
      body,
      sound: sound.soundEnabled ? 'default' : false,
      data: { type: 'FOCUS', ...(sound.soundEnabled ? speechData(title) : {}) },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: endsAt,
      channelId: channelId('alarms', sound),
    },
  });
  await wellbeing.setSpeechSchedule('focus', sound.soundEnabled ? [spoken(FOCUS, endsAt, title, true)] : []);
}

export async function cancelFocusEnd() {
  await Notifications.cancelScheduledNotificationAsync(FOCUS);
  await wellbeing.setSpeechSchedule('focus', []);
}

export async function cancelAll() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await wellbeing.setSpeechSchedule('plan', []);
  await wellbeing.setSpeechSchedule('focus', []);
}
