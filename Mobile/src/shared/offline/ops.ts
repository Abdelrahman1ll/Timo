import type { AppConfig, AppGroup, Category, Habit, Limit, Reminder, Routine, RoutineItem, Settings, SnapshotData, Task } from '../api/types';
import { addDays, diffDays } from '../domain/dates';
import { occursOn } from '../domain/recurrence';

/**
 * Every change a user can make while offline. Each op is serialisable, can be applied
 * to the local snapshot, and maps to one idempotent API request (see requests.ts).
 */
export type TaskInput = Omit<Task, 'completedAt' | 'completions' | 'category' | 'reminders' | 'assignedMemberId'> & {
  reminders: Reminder[];
};

export type Op =
  | { type: 'task.save'; task: TaskInput; isNew: boolean }
  | { type: 'task.delete'; id: string }
  | { type: 'task.complete'; id: string; date: string; completed: boolean }
  | { type: 'task.postpone'; id: string; occurrenceDate: string; date: string; copyId: string }
  | { type: 'reminder.snooze'; reminderId: string; until: string; minutes: number }
  | { type: 'category.create'; category: Category }
  | { type: 'routine.create'; routine: Pick<Routine, 'id' | 'name'> }
  | { type: 'routine.update'; id: string; patch: Partial<Pick<Routine, 'name' | 'isActive'>> }
  | { type: 'routine.delete'; id: string }
  | { type: 'item.save'; item: Omit<RoutineItem, 'completions'>; isNew: boolean }
  | { type: 'item.delete'; id: string }
  | { type: 'item.complete'; id: string; date: string; completed: boolean }
  | { type: 'habit.save'; habit: Omit<Habit, 'records'>; isNew: boolean }
  | { type: 'habit.delete'; id: string }
  | { type: 'habit.record'; id: string; date: string; count: number }
  | { type: 'app.save'; app: AppConfig }
  | { type: 'app.delete'; id: string }
  | { type: 'group.save'; group: AppGroup; applicationIds: string[]; isNew: boolean }
  | { type: 'group.delete'; id: string }
  | { type: 'limit.save'; limit: Omit<Limit, 'exceptions'>; isNew: boolean }
  | { type: 'limit.delete'; id: string }
  | { type: 'limit.exception'; limitId: string; exception: Limit['exceptions'][number] }
  | {
      type: 'focus.save';
      clientId: string;
      session: {
        plannedMinutes: number;
        breakMinutes: number;
        actualSeconds: number;
        status: 'COMPLETED' | 'CANCELLED';
        startedAt: string;
        endedAt: string;
        localDate: string;
        blockedApps: string[];
      };
    }
  | { type: 'usage.upload'; deviceId: string; records: object[] }
  | { type: 'settings.update'; patch: Partial<Settings> };

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

const patch = <T extends { id: string }>(list: T[], id: string, change: (item: T) => T) =>
  list.map((x) => (x.id === id ? change(x) : x));

const without = <T extends { id: string }>(list: T[], id: string) => list.filter((x) => x.id !== id);

/** Pure: returns the snapshot as it will look once the server accepts the op. */
export function applyOp(data: SnapshotData, op: Op): SnapshotData {
  const tasks = (next: Task[]) => ({ ...data, tasks: next });
  const routines = (next: Routine[]) => ({ ...data, routines: next });
  const items = (change: (list: RoutineItem[], routine: Routine) => RoutineItem[]) =>
    routines(data.routines.map((r) => ({ ...r, items: change(r.items, r) })));

  switch (op.type) {
    case 'task.save': {
      const previous = data.tasks.find((t) => t.id === op.task.id);
      const category = data.categories.find((c) => c.id === op.task.categoryId) ?? null;
      return tasks(
        upsert(data.tasks, {
          ...op.task,
          category,
          completedAt: previous?.completedAt ?? null,
          completions: previous?.completions ?? [],
        }),
      );
    }
    case 'task.delete':
      return tasks(without(data.tasks, op.id));
    case 'task.complete': {
      const finishing = op.completed && data.tasks.some((t) => t.id === op.id && t.recurrence === 'NONE' && !t.completedAt);
      return tasks(
        patch(data.tasks, op.id, (t) => {
          if (t.recurrence === 'NONE') return { ...t, completedAt: op.completed ? `${op.date}T12:00:00Z` : null };
          const others = t.completions.filter((c) => c.localDate !== op.date);
          return { ...t, completions: op.completed ? [...others, { localDate: op.date, skipped: false }] : others };
        }).map((t) => (finishing && t.afterTaskId === op.id ? { ...t, afterTaskId: null, date: op.date } : t)),
      );
    }
    case 'task.postpone': {
      const task = data.tasks.find((t) => t.id === op.id);
      if (!task) return data;
      const dueDateOffset = task.date && task.dueDate ? diffDays(task.date, task.dueDate) : 0;
      const dueDate = task.dueDate || task.dueTime ? addDays(op.date, dueDateOffset) : null;
      if (task.recurrence === 'NONE') return tasks(patch(data.tasks, op.id, (t) => ({ ...t, date: op.date, dueDate })));
      if (!occursOn(task, op.occurrenceDate)) return data;
      return tasks([
        ...patch(data.tasks, op.id, (t) => ({
          ...t,
          completions: [...t.completions, { localDate: op.occurrenceDate, skipped: true }],
        })),
        // Placeholder until the next sync brings the server's copy.
        { ...task, id: op.copyId, date: op.date, dueDate, recurrence: 'NONE', recurrenceDays: [], completions: [], completedAt: null },
      ]);
    }
    case 'reminder.snooze':
      return tasks(
        data.tasks.map((t) => ({
          ...t,
          reminders: patch(t.reminders, op.reminderId, (r) => ({ ...r, snoozedUntil: op.until })),
        })),
      );
    case 'category.create':
      return { ...data, categories: upsert(data.categories, op.category) };
    case 'routine.create':
      return routines(upsert(data.routines, { ...op.routine, isActive: true, items: [] }));
    case 'routine.update':
      return routines(patch(data.routines, op.id, (r) => ({ ...r, ...op.patch })));
    case 'routine.delete':
      return routines(without(data.routines, op.id));
    case 'item.save':
      return items((list, routine) => {
        if (routine.id !== op.item.routineId) return list;
        const completions = list.find((i) => i.id === op.item.id)?.completions ?? [];
        return upsert(list, { ...op.item, completions }).sort((a, b) => a.startTime.localeCompare(b.startTime));
      });
    case 'item.delete':
      return items((list) => without(list, op.id));
    case 'item.complete':
      return items((list) =>
        patch(list, op.id, (i) => {
          const others = i.completions.filter((c) => c.localDate !== op.date);
          return { ...i, completions: op.completed ? [...others, { localDate: op.date }] : others };
        }),
      );
    case 'habit.save': {
      const records = data.habits.find((h) => h.id === op.habit.id)?.records ?? [];
      return { ...data, habits: upsert(data.habits, { ...op.habit, records }) };
    }
    case 'habit.delete':
      return { ...data, habits: without(data.habits, op.id) };
    case 'habit.record':
      return {
        ...data,
        habits: patch(data.habits, op.id, (h) => {
          const others = h.records.filter((r) => r.localDate !== op.date);
          return { ...h, records: op.count ? [...others, { localDate: op.date, count: op.count }] : others };
        }),
      };
    case 'app.save':
      return { ...data, applications: upsert(data.applications, op.app) };
    case 'app.delete':
      return {
        ...data,
        applications: without(data.applications, op.id),
        limits: data.limits.filter((l) => l.applicationId !== op.id),
      };
    case 'group.save':
      return {
        ...data,
        groups: upsert(data.groups, op.group),
        applications: data.applications.map((a) => {
          if (op.applicationIds.includes(a.id)) return { ...a, groupId: op.group.id };
          return a.groupId === op.group.id ? { ...a, groupId: null } : a;
        }),
      };
    case 'group.delete':
      return {
        ...data,
        groups: without(data.groups, op.id),
        limits: data.limits.filter((l) => l.groupId !== op.id),
        applications: data.applications.map((a) => (a.groupId === op.id ? { ...a, groupId: null } : a)),
      };
    case 'limit.save': {
      const exceptions = data.limits.find((l) => l.id === op.limit.id)?.exceptions ?? [];
      return { ...data, limits: upsert(data.limits, { ...op.limit, exceptions }) };
    }
    case 'limit.delete':
      return { ...data, limits: without(data.limits, op.id) };
    case 'limit.exception':
      return {
        ...data,
        limits: patch(data.limits, op.limitId, (l) =>
          l.exceptions.some((e) => e.clientId === op.exception.clientId)
            ? l
            : { ...l, exceptions: [...l.exceptions, op.exception] },
        ),
      };
    case 'focus.save':
      return data;
    case 'usage.upload':
      return data;
    case 'settings.update':
      return { ...data, settings: { ...data.settings, ...op.patch } };
  }
}
