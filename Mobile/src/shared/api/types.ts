// Mirrors the REST contract in Backend/README.md.

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type Recurrence = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM';
export type Platform = 'ANDROID' | 'IOS';

export type Role = 'PARENT' | 'CHILD' | 'ADMIN';

export interface User {
  id: string;
  email: string;
  name: string;
  /** Missing on a session saved before roles existed, which makes it a parent account. */
  role?: Role;
}

export interface FamilyChild {
  id: string;
  name: string;
  email: string;
  connectedAt: string;
  device: { id: string; name: string; platform: 'ANDROID' | 'IOS'; lastSeenAt: string; lastSyncAt: string | null } | null;
}

export interface Family {
  id: string;
  name: string;
  children: FamilyChild[];
}

export interface PairingRequest {
  id: string;
  childName: string;
  childEmail: string;
  deviceName: string;
  platform: 'ANDROID' | 'IOS';
  requestedAt: string;
}

export type PairingState =
  | { status: 'NONE' }
  | { status: 'PENDING'; requestId: string; parentName: string }
  | { status: 'CONNECTED'; parentName: string; familyName: string; connectedAt: string };

export interface Session {
  user: User;
  deviceId: string | null;
  accessToken: string;
  refreshToken: string;
}

export interface Settings {
  timezone: string;
  language: 'en' | 'ar';
  theme: 'system' | 'light' | 'dark';
  weekStartsOn: number;
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  taskReminders: boolean;
  routineReminders: boolean;
  habitReminders: boolean;
  limitWarnings: boolean;
  announcements: boolean;
  limitWarningPercent: number;
  snoozeMinutes: number;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLong: number;
  dailyFocusGoalMinutes: number;
  dailyScreenGoalMinutes: number;
  focusAllowedApps: string[];
}

export interface Reminder {
  id: string;
  offsetMinutes: number;
  isAlarm: boolean;
  snoozedUntil: string | null;
}

export interface Category {
  id: string;
  name: string;
  color: string;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  notes: string | null;
  date: string | null;
  dueDate: string | null;
  startTime: string | null;
  dueTime: string | null;
  priority: Priority;
  categoryId: string | null;
  category: Category | null;
  recurrence: Recurrence;
  recurrenceDays: number[];
  recurrenceEnd: string | null;
  completedAt: string | null;
  reminders: Reminder[];
  completions: { localDate: string; skipped: boolean }[];
  /** Set when a parent gave this task; the child may only complete it. */
  assignedMemberId?: string | null;
  /** The task this one waits for: it has no time until that one is done. */
  afterTaskId?: string | null;
}

export interface RoutineItem {
  id: string;
  routineId: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string | null;
  days: number[];
  reminderOffset: number | null;
  completions: { localDate: string }[];
}

export interface Routine {
  id: string;
  name: string;
  isActive: boolean;
  items: RoutineItem[];
}

export interface Habit {
  id: string;
  title: string;
  description: string | null;
  color: string;
  frequency: 'DAILY' | 'WEEKLY';
  days: number[];
  targetCount: number;
  reminderTime: string | null;
  startDate: string;
  records: { localDate: string; count: number }[];
}

export interface AppConfig {
  id: string;
  deviceId: string | null;
  platform: Platform;
  appIdentifier: string;
  displayName: string;
  category: string | null;
  isControlled: boolean;
  blockInFocus: boolean;
  groupId: string | null;
}

export interface AppGroup {
  id: string;
  name: string;
  color: string;
}

export interface BlockWindow {
  days: number[];
  start: string;
  end: string;
}

export interface Limit {
  id: string;
  scope: 'APP' | 'GROUP';
  applicationId: string | null;
  groupId: string | null;
  dailyMinutes: number | null;
  dayOverrides: Record<string, number> | null;
  blockWindows: BlockWindow[] | null;
  allowExceptions: boolean;
  exceptionMinutes: number;
  maxExceptionsPerDay: number;
  isEnabled: boolean;
  exceptions: { clientId: string; grantedAt: string; expiresAt: string; localDate: string }[];
}

export interface ParentRule {
  id: string;
  /** "*" is the whole phone. */
  appIdentifier: string;
  appName: string;
  blocked: boolean;
  dailyMinutes: number | null;
  dayOverrides: Record<string, number> | null;
  blockWindows: BlockWindow[] | null;
  /** Optional while a device is using a server before the extension migration. */
  allowExceptions?: boolean;
  exceptionMinutes?: number;
  maxExceptionsPerDay?: number;
}

export interface ControlledApp {
  appIdentifier: string;
  displayName: string;
  category: string | null;
  /** Older servers do not return it; those apps are shown as downloaded until their next device report. */
  isSystem?: boolean;
  usedSec: number;
  launches: number;
  rule: ParentRule | null;
}

export interface ChildControl {
  childName: string;
  protectionActive: boolean;
  platform: 'ANDROID' | 'IOS' | null;
  lastSyncAt: string | null;
  totalSec: number;
  phoneRule: ParentRule | null;
  apps: ControlledApp[];
}

export interface SnapshotData {
  settings: Settings;
  tasks: Task[];
  routines: Routine[];
  habits: Habit[];
  applications: AppConfig[];
  groups: AppGroup[];
  limits: Limit[];
  categories: Category[];
  /** Set by a parent; the child cannot change them. */
  restrictions: ParentRule[];
  /** Alarms a parent set for this child, still to ring or not yet confirmed. */
  alarms: ChildAlarm[];
}

export interface ChildAlarm {
  id: string;
  taskId: string | null;
  title: string;
  body: string;
  nextAt: string | null;
  repeatMinutes: number | null;
  maxSends: number;
  /** Rings the server has sent; each ring is named by its index from 0. */
  sendCount: number;
  receivedSends: number;
}

export type TaskStatus = 'completed' | 'pending' | 'overdue' | 'scheduled';

export type AssignedTask = Pick<
  Task,
  'id' | 'title' | 'description' | 'date' | 'dueDate' | 'startTime' | 'dueTime' | 'priority' | 'recurrence' | 'recurrenceDays' | 'recurrenceEnd' | 'completedAt'
> & { reminders: Pick<Reminder, 'id' | 'offsetMinutes' | 'isAlarm'>[]; status: TaskStatus };

export type AssignedTaskInput = Pick<
  Task,
  'title' | 'description' | 'dueDate' | 'startTime' | 'dueTime' | 'priority' | 'recurrence' | 'recurrenceDays' | 'recurrenceEnd'
> & { date: string; reminders: Pick<Reminder, 'offsetMinutes' | 'isAlarm'>[] };

export interface ChildProgress {
  childName: string;
  summary: { completed: number; pending: number; overdue: number; percentage: number };
  tasks: AssignedTask[];
}

export interface SentAlarm {
  id: string;
  title: string;
  message: string | null;
  taskId: string | null;
  taskTitle: string | null;
  fireAt: string;
  nextAt: string | null;
  repeatMinutes: number | null;
  maxSends: number;
  sendCount: number;
  lastSentAt: string | null;
  received: boolean;
  receivedAt: string | null;
  completedAfter: boolean;
}

export interface RemainingTime {
  /** "*" is the whole phone. */
  appIdentifier: string;
  appName: string;
  blocked: boolean;
  allowanceMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
}

export interface AppUsageTotal {
  appIdentifier: string;
  appName: string;
  durationSec: number;
  launches: number;
}

export interface DashboardChild {
  id: string;
  name: string;
  device: {
    name: string;
    platform: 'ANDROID' | 'IOS';
    lastSeenAt: string;
    lastSyncAt: string | null;
    online: boolean;
    status: 'ACTIVE' | 'TEMPORARILY_OFFLINE' | 'UNREACHABLE';
    /** Set while the phone has stopped checking in. */
    offlineSince?: string | null;
    removalProtectionActive?: boolean;
  } | null;
  protectionActive: boolean;
  deviceUsageLimit: {
    enabled: boolean;
    dailyMinutes: number | null;
    usedSec: number | null;
    remainingSec: number | null;
    expired: boolean;
    enforcement: 'DISABLED' | 'ENFORCED' | 'PARTIAL' | 'UNAVAILABLE';
  };
  /** Null when the phone has sent nothing today. */
  screenSec: number | null;
  topApps: AppUsageTotal[];
  restrictions: RemainingTime[];
  weekViolations: number;
  tasks: ChildProgress['summary'];
  alarms: { waiting: number; unconfirmed: number };
}

export interface ChildReport {
  childName: string;
  from: string;
  to: string;
  today: string;
  connectedSince: string;
  days: { date: string; screenSec: number | null; violations: number }[];
  totals: {
    screenSec: number;
    averageSec: number | null;
    violations: number;
    tasksDone: number;
    tasksTotal: number;
    alarmsSent: number;
    alarmsReceived: number;
  };
  apps: (AppUsageTotal & { daily: number[] })[];
  violations: { date: string; appIdentifier: string; appName: string; blocked: boolean; allowanceMinutes: number; usedMinutes: number }[];
  restrictions: RemainingTime[];
}

export interface NewAlarm {
  title: string;
  message?: string | null;
  taskId?: string | null;
  fireAt?: string;
  repeatMinutes?: number | null;
  repeats?: number;
}

export type Snapshot =
  | { version: number; changed: false }
  | { version: number; changed: true; data: SnapshotData };

export interface DayMetrics {
  date: string;
  tasksDone: number;
  tasksTotal: number;
  habitsDone: number;
  habitsTotal: number;
  focusMinutes: number;
  screenMinutes: number | null;
  score: number | null;
}

export interface Report {
  days: DayMetrics[];
  totals: {
    tasksDone: number;
    tasksTotal: number;
    focusMinutes: number;
    screenMinutes: number;
    averageScore: number | null;
  };
}

export interface Dashboard {
  today: DayMetrics;
  week: DayMetrics[];
  topApps: { appIdentifier: string; appName: string; durationSec: number }[];
}

export interface FocusStats {
  todayMinutes: number;
  goalMinutes: number;
  goalStreak: number;
  completedSessions: number;
  totalMinutes: number;
  week: { date: string; minutes: number }[];
}

export interface FocusSession {
  clientId: string;
  plannedMinutes: number;
  actualSeconds: number;
  status: 'RUNNING' | 'COMPLETED' | 'CANCELLED';
  startedAt: string;
  localDate: string;
}

export type LiveKind = 'SCREEN' | 'CAMERA' | 'MICROPHONE';
export type Facing = 'front' | 'back';
export type LiveEndReason = 'parent' | 'child' | 'declined' | 'expired' | 'lost' | 'timeout' | 'disconnected';

export interface LiveSession {
  id: string;
  kind: LiveKind;
  facing: Facing;
  status: 'REQUESTED' | 'ACTIVE' | 'ENDED';
  reason: LiveEndReason | null;
  childId: string;
  childName: string;
  parentName: string;
}

export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface LiveSignal {
  type: 'offer' | 'answer' | 'candidate';
  sdp?: string;
  candidate?: { candidate: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
}

export interface LiveDiagnostics {
  event: 'state' | 'media' | 'stats' | 'ended';
  connectionState?: 'new' | 'connecting' | 'connected' | 'disconnected' | 'failed' | 'closed';
  iceConnectionState?: 'new' | 'checking' | 'connected' | 'completed' | 'disconnected' | 'failed' | 'closed';
  iceGatheringState?: 'new' | 'gathering' | 'complete';
  selectedCandidateType?: 'host' | 'srflx' | 'prflx' | 'relay';
  selectedProtocol?: 'udp' | 'tcp';
  dtlsState?: 'new' | 'connecting' | 'connected' | 'closed' | 'failed';
  videoFramesReceived?: number;
  audioPacketsReceived?: number;
  durationMs?: number;
}

export type LiveUpdate = LiveSession & { signals: (LiveSignal & { seq: number })[] };

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface UsageSummary {
  totalSec: number;
  days: { date: string; durationSec: number }[];
  apps: { appIdentifier: string; appName: string; durationSec: number; launchCount: number }[];
}

export interface Device {
  id: string;
  name: string;
  platform: Platform;
  lastSeenAt: string;
  lastSyncAt: string | null;
}
