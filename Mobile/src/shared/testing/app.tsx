import { render, renderHook } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { Provider } from 'react-redux';
import { api } from '../api/api';
import type { AppConfig, Habit, Limit, Routine, SnapshotData, Task } from '../api/types';
import '../i18n';
import { dataActions, emptySnapshot } from '../store/data';
import { sessionActions } from '../store/session';
import { makeStore, type AppStore } from '../store/store';

const stores: AppStore[] = [];

afterEach(() => {
  // Drops query cache timers so Jest can exit.
  stores.splice(0).forEach((store) => store.dispatch(api.util.resetApiState()));
});

export const USER = { id: 'user-1', email: 'sara@example.com', name: 'Sara', role: 'PARENT' as const };

export function signedOutStore() {
  const store = makeStore();
  store.dispatch(sessionActions.restored({ user: null, deviceId: null, onboarded: false }));
  stores.push(store);
  return store;
}

export function signedInStore(data: Partial<SnapshotData> = {}) {
  const store = signedOutStore();
  store.dispatch(sessionActions.signedIn({ user: USER, deviceId: 'device-1' }));
  store.dispatch(dataActions.pulled({ version: 1, data: { ...emptySnapshot, ...data } }));
  return store;
}

const wrap = (store: AppStore) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <Provider store={store}>{children}</Provider>;
  };

export const renderWithApp = (ui: ReactElement, store = signedInStore()) => render(ui, { wrapper: wrap(store) });

export const renderLogic = <T,>(hook: () => T, store = signedInStore()) => renderHook(hook, { wrapper: wrap(store) });

/** The operations a screen has queued for the server, oldest first. */
export const queued = (store: AppStore) => store.getState().data.outbox.map((entry) => entry.op);

export const makeTask = (patch: Partial<Task> = {}): Task => ({
  id: 'task-1', title: 'Write report', description: null, notes: null, date: null, dueDate: null, startTime: null, dueTime: null,
  priority: 'MEDIUM', categoryId: null, category: null, recurrence: 'NONE', recurrenceDays: [], recurrenceEnd: null,
  completedAt: null, reminders: [], completions: [], ...patch,
});

export const makeHabit = (patch: Partial<Habit> = {}): Habit => ({
  id: 'habit-1', title: 'Read', description: null, color: '#14B8A6', frequency: 'DAILY', days: [1, 2, 3, 4, 5, 6, 7],
  targetCount: 1, reminderTime: null, startDate: '2026-01-01', records: [], ...patch,
});

export const makeRoutine = (patch: Partial<Routine> = {}): Routine => ({
  id: 'routine-1', name: 'Morning', isActive: true,
  items: [{ id: 'item-1', routineId: 'routine-1', title: 'Stretch', description: null, startTime: '07:00', endTime: null, days: [1, 2, 3, 4, 5, 6, 7], reminderOffset: 0, completions: [] }],
  ...patch,
});

export const makeApp = (patch: Partial<AppConfig> = {}): AppConfig => ({
  id: 'app-1', deviceId: null, platform: 'IOS', appIdentifier: 'ios:selection:a', displayName: 'Chat', category: null,
  isControlled: true, blockInFocus: false, groupId: null, ...patch,
});

export const makeLimit = (patch: Partial<Limit> = {}): Limit => ({
  id: 'limit-1', scope: 'APP', applicationId: 'app-1', groupId: null, dailyMinutes: 60, dayOverrides: null, blockWindows: null,
  allowExceptions: true, exceptionMinutes: 5, maxExceptionsPerDay: 2, isEnabled: true, exceptions: [], ...patch,
});
