import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Settings, SnapshotData } from '../api/types';
import { applyOp, type Op } from '../offline/ops';
import { sessionActions } from './session';

export const defaultSettings: Settings = {
  timezone: 'UTC',
  language: 'en',
  theme: 'light',
  weekStartsOn: 1,
  notificationsEnabled: true,
  soundEnabled: true,
  vibrationEnabled: true,
  taskReminders: true,
  routineReminders: true,
  habitReminders: true,
  limitWarnings: true,
  announcements: true,
  limitWarningPercent: 80,
  snoozeMinutes: 10,
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLong: 4,
  dailyFocusGoalMinutes: 120,
  dailyScreenGoalMinutes: 180,
  focusAllowedApps: [],
};

export const emptySnapshot: SnapshotData = {
  settings: defaultSettings,
  tasks: [],
  routines: [],
  habits: [],
  applications: [],
  groups: [],
  limits: [],
  categories: [],
  restrictions: [],
  alarms: [],
};

export interface ActiveFocus {
  clientId: string;
  phase: 'focus' | 'break';
  startedAt: number;
  endsAt: number;
  plannedMinutes: number;
  breakMinutes: number;
  completedInCycle: number;
  blockedApps: string[];
}

export interface DataState {
  /** Last configuration received from the server. */
  snapshot: SnapshotData;
  version: number;
  syncedAt: number | null;
  /** Changes not yet accepted by the server, oldest first. */
  outbox: { key: string; op: Op; failure?: string; attempts?: number; nextAttemptAt?: number }[];
  /** Changes the server refused, shown to the user until dismissed. */
  rejected: string[];
  rejectedOps: { key: string; message: string }[];
  /** Recently accepted operations let an open form safely retry after a delayed sync. */
  completed: { key: string; op: Op }[];
  focus: ActiveFocus | null;
  /** Local snoozes for reminders that have no server record (routines, habits). */
  snoozes: Record<string, { fireAt: string; title: string }>;
}

export const initialData: DataState = {
  snapshot: emptySnapshot,
  version: 0,
  syncedAt: null,
  outbox: [],
  rejected: [],
  rejectedOps: [],
  completed: [],
  focus: null,
  snoozes: {},
};

const slice = createSlice({
  name: 'data',
  initialState: initialData,
  reducers: {
    hydrated: (_, action: PayloadAction<DataState>) => ({
      ...initialData,
      ...action.payload,
      rejectedOps: action.payload.rejectedOps ?? [],
      completed: action.payload.completed ?? [],
    }),
    enqueued(state, action: PayloadAction<{ key: string; op: Op }>) {
      const existing = state.outbox.find((entry) => entry.key === action.payload.key);
      if (existing) {
        existing.op = action.payload.op;
        delete existing.failure;
        // Pressing Save again sends now, without waiting out the pause after a failure.
        delete existing.nextAttemptAt;
      } else {
        state.outbox.push(action.payload);
      }
      const previousFailure = state.rejectedOps.find((entry) => entry.key === action.payload.key);
      if (previousFailure) {
        const index = state.rejected.lastIndexOf(previousFailure.message);
        if (index >= 0) state.rejected.splice(index, 1);
      }
      state.rejectedOps = state.rejectedOps.filter((entry) => entry.key !== action.payload.key);
      state.completed = state.completed.filter((entry) => entry.key !== action.payload.key);
    },
    /** The server accepted the op: fold it into the snapshot so nothing flickers before the next pull. */
    accepted(state, action: PayloadAction<string>) {
      const entry = state.outbox.find((e) => e.key === action.payload);
      if (!entry) return;
      state.snapshot = applyOp(state.snapshot as SnapshotData, entry.op as Op);
      state.outbox = state.outbox.filter((e) => e.key !== action.payload);
      state.completed = [...state.completed.filter((item) => item.key !== action.payload), { key: entry.key, op: entry.op }].slice(-100);
    },
    rejected(state, action: PayloadAction<{ key: string; message: string }>) {
      state.outbox = state.outbox.filter((e) => e.key !== action.payload.key);
      state.rejected.push(action.payload.message);
      state.rejectedOps = [
        ...state.rejectedOps.filter((entry) => entry.key !== action.payload.key),
        action.payload,
      ].slice(-100);
      state.completed = state.completed.filter((entry) => entry.key !== action.payload.key);
      state.version = 0;
    },
    deferred(state, action: PayloadAction<{ key: string; message?: string; attempts?: number }>) {
      const entry = state.outbox.find((e) => e.key === action.payload.key);
      if (!entry) return;
      if (action.payload.message) entry.failure = action.payload.message;
      else delete entry.failure;
      entry.attempts = action.payload.attempts ?? (entry.attempts ?? 0) + 1;
      entry.nextAttemptAt = Date.now() + Math.min(30_000 * (2 ** Math.max(0, entry.attempts - 1)), 15 * 60_000);
    },
    discarded(state, action: PayloadAction<string[]>) {
      const keys = new Set(action.payload);
      state.outbox = state.outbox.filter((entry) => !keys.has(entry.key));
      state.rejectedOps = state.rejectedOps.filter((entry) => !keys.has(entry.key));
    },
    dismissedRejections(state) {
      state.rejected = [];
      state.rejectedOps = [];
    },
    pulled(state, action: PayloadAction<{ version: number; data?: SnapshotData }>) {
      state.version = action.payload.version;
      state.syncedAt = Date.now();
      if (action.payload.data) state.snapshot = action.payload.data;
    },
    focusChanged(state, action: PayloadAction<ActiveFocus | null>) {
      state.focus = action.payload;
    },
    snoozed(state, action: PayloadAction<{ key: string; fireAt: string; title: string }>) {
      const { key, ...value } = action.payload;
      const now = new Date().toISOString();
      for (const [k, v] of Object.entries(state.snoozes)) if (v.fireAt < now) delete state.snoozes[k];
      state.snoozes[key] = value;
    },
  },
  extraReducers: (builder) => builder.addCase(sessionActions.signedOut, () => initialData),
});

export const dataActions = slice.actions;
export const dataReducer = slice.reducer;

/** What the user sees: the server's snapshot with pending changes applied on top. */
export const selectView = createSelector(
  [(state: { data: DataState }) => state.data.snapshot, (state: { data: DataState }) => state.data.outbox],
  (snapshot, outbox) => outbox.reduce((data, entry) => applyOp(data, entry.op), snapshot),
);
