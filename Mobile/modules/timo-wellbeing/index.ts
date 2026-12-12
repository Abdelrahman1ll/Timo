import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { NativeRules } from './src/rules';

export type { NativeRules, NativeStrings } from './src/rules';
export { buildRules } from './src/rules';

export interface Capabilities {
  /** Android: Usage Access. iOS: Family Controls authorization. */
  usageAccess: boolean;
  /** Android only: "Display over other apps", required to cover a blocked app. */
  overlay: boolean;
  exactAlarms: boolean;
  batteryUnrestricted: boolean;
  monitoring: boolean;
  /** Whether the person has explicitly changed the default protection switch. */
  monitoringConfigured?: boolean;
  /** Android only: the app is an active device administrator; this alone does not prevent removal. */
  deviceAdmin: boolean;
  /** Android only: Android has provisioned this app as the fully managed Device Owner. */
  deviceOwner: boolean;
  /** Android only: the accessibility service that closes screens removing Timo itself is on. */
  uninstallWatch: boolean;
  /** Android: Device Owner policy blocks this app's uninstall. iOS: deleting any app is locked. */
  uninstallBlocked: boolean;
  /** Android only: system restrictions against app management, safe boot, debugging and factory reset are active. */
  servicesProtected: boolean;
  /** Android only: Device Owner policy currently suspends launchable apps for a whole-phone limit. */
  wholePhoneLimitActive: boolean;
  /** Android only: the non-owner removal reminder is enabled. */
  guard: boolean;
}

export type PermissionKind = 'usageAccess' | 'overlay' | 'exactAlarms' | 'batteryUnrestricted' | 'deviceAdmin' | 'uninstallWatch' | 'removalGuard';

/** The words shown in the legacy Device Admin explanation and deactivation warning. */
export interface GuardTexts {
  explain: string;
  warning: string;
  /** The screen that covers an attempt to remove the app. */
  blockedTitle: string;
  blockedBody: string;
  enterPassword: string;
  back: string;
}

export interface InstalledApp {
  packageName: string;
  label: string;
  category: string | null;
  isSystem: boolean;
  icon: string | null;
}

export interface AppUsage {
  packageName: string;
  totalMs: number;
  launches: number;
}

export interface GrantedException {
  clientId: string;
  limitId: string;
  grantedAt: string;
  expiresAt: string;
  localDate: string;
}

export interface IosSelection {
  selectionId: string;
  applications: number;
  categories: number;
}

/** One thing to read aloud, at the moment its notification appears. */
export interface SpokenItem {
  key: string;
  at: number;
  text: string;
  language: string;
  /** Read even when the phone is silenced. */
  alarm: boolean;
}

/** What came of reading something aloud. */
export type SpeechResult = 'spoken' | 'silent' | 'noVoice';

/** "needsPermission": Android's screen for letting Timo install apps was opened; ask again afterwards. */
export type InstallResult = 'started' | 'needsPermission';

type LiveEvent = 'onLiveStop' | 'onLiveTick';

/** Empty when the child has not answered outside the app. */
export type LiveAnswer = 'allow' | 'decline' | '';

interface TimoWellbeingNative {
  getCapabilities(): Promise<Capabilities>;
  requestPermission(kind: PermissionKind): Promise<void>;
  setRules(json: string): Promise<void>;
  setMonitoring(enabled: boolean): Promise<void>;
  setMonitoringSilently?(enabled: boolean): Promise<void>;
  drainExceptions(): Promise<GrantedException[]>;
  // Android only
  setSpeechSchedule?(group: string, json: string): Promise<void>;
  remoteInput?(json: string): Promise<boolean>;
  setHeartbeat?(url: string, deviceId: string, token: string): Promise<void>;
  heartbeatDevice?(): Promise<string>;
  speak?(text: string, language: string): Promise<SpeechResult>;
  openVoiceSettings?(): Promise<void>;
  announce?(key: string, text: string, urgent: boolean): Promise<void>;
  setNotificationSound?(sound: string, channels: string): Promise<void>;
  playSound?(id: string): Promise<SpeechResult>;
  unlockPhone?(minutes: number): Promise<void>;
  setGuard?(enabled: boolean, texts: string): Promise<void>;
  requestAuthorizedRemoval?(): Promise<void>;
  removeWithParentApproval?(): Promise<void>;
  allowSettingsChange?(): Promise<void>;
  startLiveNotice?(kind: string, title: string, body: string, stop: string): Promise<void>;
  stopLiveNotice?(): Promise<void>;
  takeLiveAnswer?(sessionId: string): Promise<LiveAnswer>;
  addListener?(event: LiveEvent, listener: () => void): { remove(): void };
  getInstalledApps?(): Promise<InstalledApp[]>;
  getUsage?(startMs: number, endMs: number): Promise<AppUsage[]>;
  appVersionCode?(): Promise<number>;
  downloadApk?(url: string, sha256: string): Promise<string>;
  installApk?(path: string): Promise<InstallResult>;
  // iOS only
  pickApps?(selectionId: string, title: string): Promise<IosSelection | null>;
}

const native = requireOptionalNativeModule<TimoWellbeingNative>('TimoWellbeing');

const unsupported: Capabilities = {
  usageAccess: false,
  overlay: false,
  exactAlarms: false,
  batteryUnrestricted: false,
  monitoring: false,
  deviceOwner: false,
  uninstallWatch: false,
  uninstallBlocked: false,
  servicesProtected: false,
  wholePhoneLimitActive: false,
  deviceAdmin: false,
  guard: false,
};

/**
 * Device-level monitoring and restriction. Absent in Expo Go, on web and in tests;
 * callers must check `isAvailable` rather than pretend.
 */
export const wellbeing = {
  isAvailable: native !== null,
  /** Only Android lets an app read the installed apps and their usage times. */
  canReadUsage: native !== null && Platform.OS === 'android',
  getCapabilities: () => native?.getCapabilities() ?? Promise.resolve(unsupported),
  requestPermission: (kind: PermissionKind) => native?.requestPermission(kind) ?? Promise.resolve(),
  setRules: (rules: NativeRules) => native?.setRules(JSON.stringify(rules)) ?? Promise.resolve(),
  setMonitoring: (enabled: boolean) => native?.setMonitoring(enabled) ?? Promise.resolve(),
  setMonitoringSilently: (enabled: boolean) => native?.setMonitoringSilently?.(enabled) ?? Promise.resolve(),
  /** The standing notification of a live viewing; its button raises `onLiveStop`. */
  startLiveNotice: (kind: string, title: string, body: string, stop: string) =>
    native?.startLiveNotice?.(kind, title, body, stop) ?? Promise.resolve(),
  stopLiveNotice: () => native?.stopLiveNotice?.() ?? Promise.resolve(),
  /** Android: closes the request window shown over other apps and returns what the child tapped there. */
  takeLiveAnswer: (sessionId: string) => native?.takeLiveAnswer?.(sessionId) ?? Promise.resolve<LiveAnswer>(''),
  onLive: (event: LiveEvent, listener: () => void): (() => void) => {
    const subscription = native?.addListener?.(event, listener);
    return () => subscription?.remove();
  },
  /** Enables Device Owner removal only after the backend consumes the parent's device-bound grant. */
  setGuard: (enabled: boolean, texts: GuardTexts) => native?.setGuard?.(enabled, JSON.stringify(texts)) ?? Promise.resolve(),
  requestAuthorizedRemoval: () => {
    const request = native?.requestAuthorizedRemoval;
    return request ? request() : Promise.reject(new Error('Android Device Owner removal is unavailable.'));
  },
  /** Gives up removal protection; Android also opens its uninstaller. Call only once the parent's password was accepted. */
  removeWithParentApproval: () => native?.removeWithParentApproval?.() ?? Promise.resolve(),
  /** Unlocks the guarded permission screens for a short while. Call only once the parent's password was accepted. */
  allowSettingsChange: () => native?.allowSettingsChange?.() ?? Promise.resolve(),
  getInstalledApps: () => native?.getInstalledApps?.() ?? Promise.resolve<InstalledApp[]>([]),
  getUsage: (startMs: number, endMs: number) => native?.getUsage?.(startMs, endMs) ?? Promise.resolve<AppUsage[]>([]),
  /** Whether the phone can read reminders aloud while the app is closed. */
  canSpeak: native?.speak !== undefined,
  speak: (text: string, language: string) => native?.speak?.(text, language) ?? Promise.resolve<SpeechResult>('spoken'),
  openVoiceSettings: () => native?.openVoiceSettings?.() ?? Promise.resolve(),
  /** Android: says a title through the speaker; an urgent one even on silent. Each key is said once. */
  announce: (key: string, text: string, urgent: boolean) => native?.announce?.(key, text, urgent) ?? Promise.resolve(),
  /** Android: tells pushed notifications which sound was chosen, and which channel carries it. */
  setNotificationSound: (sound: string, channels: Record<string, string>) =>
    native?.setNotificationSound?.(sound, JSON.stringify(channels)) ?? Promise.resolve(),
  /** Android: plays one of the offered notification sounds. */
  playSound: (id: string) => native?.playSound?.(id) ?? Promise.resolve<SpeechResult>('spoken'),
  /** Android: lifts the whole-phone lock for a while. Call only once the parent's password was accepted. */
  unlockPhone: (minutes: number) => native?.unlockPhone?.(minutes) ?? Promise.resolve(),
  /** Replaces everything one group was going to read. */
  setSpeechSchedule: (group: 'plan' | 'focus', items: SpokenItem[]) =>
    native?.setSpeechSchedule?.(group, JSON.stringify(items)) ?? Promise.resolve(),
  /** Android: plays a parent's touch on this phone; false when the accessibility service is off. */
  remoteInput: (json: string) => native?.remoteInput?.(json) ?? Promise.resolve(false),
  /** Lets a child's phone check in with the app closed. An empty device id stops it. */
  setHeartbeat: (url: string, deviceId: string, token: string) => native?.setHeartbeat?.(url, deviceId, token) ?? Promise.resolve(),
  /** The device already checking in, or empty. */
  heartbeatDevice: () => native?.heartbeatDevice?.() ?? Promise.resolve(''),
  /** Android: a new version of the app can be downloaded and installed from the server. */
  canInstallApk: native?.installApk !== undefined,
  appVersionCode: () => native?.appVersionCode?.() ?? Promise.resolve(0),
  /** Resolves with the path of the downloaded file, checked against its hash. */
  downloadApk: (url: string, sha256: string) => native?.downloadApk?.(url, sha256) ?? Promise.resolve(''),
  installApk: (path: string) => native?.installApk?.(path) ?? Promise.resolve<InstallResult>('started'),
  drainExceptions: () => native?.drainExceptions() ?? Promise.resolve<GrantedException[]>([]),
  pickApps: (selectionId: string, title: string) =>
    native?.pickApps?.(selectionId, title) ?? Promise.resolve<IosSelection | null>(null),
};
