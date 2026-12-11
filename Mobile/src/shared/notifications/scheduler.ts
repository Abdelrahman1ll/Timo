import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';
import { AndroidAudioContentType, AndroidAudioUsage, AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { wellbeing } from '../../../modules/timo-wellbeing';
import type { Settings } from '../api/types';
import i18n from '../i18n';
import { localStore } from '../services/secureStorage';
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

/** `voice` rings and then reads the title aloud; the rest are sounds. The tones ship with the Android app only. */
export type NotificationSound = 'voice' | 'default' | 'chime' | 'bell' | 'marimba';
export const soundChoices = (platform: string): NotificationSound[] =>
  platform === 'android' ? ['voice', 'default', 'chime', 'bell', 'marimba'] : ['voice', 'default'];

const SOUND_KEY = 'notificationSound';

/** Chosen per phone, so it is kept here rather than synced with the account. */
export const notificationSound = async () => (await localStore.read<NotificationSound>(SOUND_KEY)) ?? 'voice';

export async function saveNotificationSound(choice: NotificationSound) {
  await localStore.write(SOUND_KEY, choice);
  await ensureChannels(LOUD);
}

/** Reads a server message, if the voice is what was chosen. "Time is up" is said even on a silenced phone. */
export async function readAloud(text: string, type?: unknown, key?: string) {
  if ((await notificationSound()) !== 'voice') return;
  if (key && wellbeing.canSpeak) return wellbeing.announce(key, text, type === 'PHONE_LIMIT_REACHED');
  return speak(text);
}

type Sound = Pick<Settings, 'soundEnabled' | 'vibrationEnabled'>;

const baseChannelId = (channel: Channel, sound: Sound) =>
  `${channel}-s${Number(sound.soundEnabled)}v${Number(sound.vibrationEnabled)}`;

/** Android channels are immutable once created, so each sound/vibration choice gets its own. */
const channelId = (channel: Channel, sound: Sound, choice: NotificationSound) => {
  const base = baseChannelId(channel, sound);
  if (!sound.soundEnabled) return base;
  const chosen = choice === 'default' ? base : `${base}-${choice}`;
  // `-loud` replaces channels that phones already hold with a silent or quiet sound.
  return channel === 'alarms' || choice === 'voice' ? `${chosen}-loud` : chosen;
};

/**
 * With the voice chosen a sound still rings first: many phones have no voice for
 * Arabic, and a notification must never arrive in silence.
 */
const channelSound = (channel: Channel, choice: NotificationSound) => {
  if (choice === 'voice') return channel === 'alarms' ? 'timo_alarm.wav' : 'timo_chime.wav';
  if (choice === 'default') return channel === 'alarms' ? 'timo_alarm.wav' : 'default';
  return `timo_${choice}.wav`;
};

/** What a parent's alarm uses, matching the channel the server names. */
const LOUD: Sound = { soundEnabled: true, vibrationEnabled: true };

async function createChannel(channel: Channel, sound: Sound, choice: NotificationSound) {
  const alarm = channel === 'alarms';
  await Notifications.setNotificationChannelAsync(channelId(channel, sound, choice), {
    name: i18n.t(`common:channel.${channel}`),
    importance: alarm ? AndroidImportance.MAX : AndroidImportance.HIGH,
    // Android persists a channel's sound. Set it explicitly so this never
    // degrades to a banner-only alert on devices with a quiet default channel.
    sound: sound.soundEnabled ? channelSound(channel, choice) : null,
    // An alarm plays at the phone's alarm volume, which is far louder than its notification volume.
    ...(alarm
      ? { audioAttributes: { usage: AndroidAudioUsage.ALARM, contentType: AndroidAudioContentType.SONIFICATION } }
      : {}),
    enableVibrate: sound.vibrationEnabled,
    vibrationPattern: sound.vibrationEnabled ? (alarm ? [0, 500, 300, 500, 300, 500] : [0, 250, 150, 250]) : null,
  });
}

export async function ensureChannels(sound: Sound) {
  if (Platform.OS === 'android') {
    const choice = await notificationSound();
    for (const channel of ['reminders', 'alarms'] as const) await createChannel(channel, sound, choice);
    // Pushed by the server for parents and children, whatever the user's own switches say.
    for (const channel of ['reminders', 'alarms'] as const) await createChannel(channel, LOUD, choice);
    // The server names the default channels; a push is moved to the ones with the chosen sound.
    await wellbeing.setNotificationSound(choice, {
      [baseChannelId('reminders', LOUD)]: channelId('reminders', LOUD, choice),
      [baseChannelId('alarms', LOUD)]: channelId('alarms', LOUD, choice),
    });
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

/** Android: an alarm-clock alarm rings on the minute; other kinds may be held back to save battery. */
const DELIVERY = 'alarmClock';

const fingerprint = (n: PlannedNotification, channel: string, choice: NotificationSound) =>
  `${n.fireAt}|${n.title}|${n.body}|${channel}|${choice}|${DELIVERY}`;

const spoken = (key: string, at: number, text: string, alarm: boolean) => ({ key, at, text, language: i18n.language, alarm });

/** A phone that cannot speak while closed reads the text when the open app receives the notification. */
const speechData = (text: string) => (wellbeing.canSpeak ? {} : { speechText: text });

/**
 * Makes the pending notifications match the plan: obsolete ones are cancelled,
 * changed ones replaced, unchanged ones left alone.
 */
export async function applyPlan(plan: PlannedNotification[], sound: Sound) {
  await ensureChannels(sound);
  const choice = await notificationSound();
  const voice = choice === 'voice';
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
    const channel = channelId(item.channel, used, choice);
    const mark = fingerprint(item, channel, choice);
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
          ...(voice && used.soundEnabled ? speechData(item.title) : {}),
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: item.fireAt,
        channelId: channel,
        delivery: DELIVERY,
      },
    });
  }
  await wellbeing.setSpeechSchedule(
    'plan',
    [...wanted.values()]
      .filter((item) => voice && (item.urgent || sound.soundEnabled))
      .map((item) => spoken(item.key, item.fireAt, item.title, item.channel === 'alarms')),
  );
}

/** Shows a message from the server at once, under the identifier a push of it would use. */
export async function presentNow(
  identifier: string,
  content: { title: string; body: string; data: Record<string, string> },
  channel: Channel,
) {
  const choice = await notificationSound();
  if (Platform.OS === 'android') await createChannel(channel, LOUD, choice);
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { ...content, sound: 'default' },
    trigger: Platform.OS === 'android' ? { channelId: channelId(channel, LOUD, choice) } : null,
  });
}

/**
 * Confirms on this phone something the person just did, read aloud if that is the choice.
 * It has no type, so it is not added to the notifications page. Never fails the action it reports.
 */
export async function confirmChange(title: string, body: string) {
  try {
    if (!(await notificationsAllowed())) return;
    const key = `change:${Date.now()}`;
    await presentNow(key, { title, body, data: { key, speechText: `${title}: ${body}` } }, 'reminders');
  } catch (error) {
    console.warn('Confirming a change failed:', (error as Error).message);
  }
}

export async function scheduleFocusEnd(endsAt: number, title: string, body: string, sound: Sound) {
  await ensureChannels(sound);
  const choice = await notificationSound();
  const voice = choice === 'voice' && sound.soundEnabled;
  await Notifications.scheduleNotificationAsync({
    identifier: FOCUS,
    content: {
      title,
      body,
      sound: sound.soundEnabled ? 'default' : false,
      data: { type: 'FOCUS', ...(voice ? speechData(title) : {}) },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: endsAt,
      channelId: channelId('alarms', sound, choice),
      delivery: DELIVERY,
    },
  });
  await wellbeing.setSpeechSchedule('focus', voice ? [spoken(FOCUS, endsAt, title, true)] : []);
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
