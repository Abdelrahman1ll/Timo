// Mirrors the REST contract in Backend/README.md.

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type Recurrence = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM';
export type Platform = 'ANDROID' | 'IOS';

export interface User {
  id: string;
  email: string;
  name: string;
}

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

export interface SnapshotData {
  settings: Settings;
  tasks: Task[];
  routines: Routine[];
  habits: Habit[];
  applications: AppConfig[];
  groups: AppGroup[];
  limits: Limit[];
  categories: Category[];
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
