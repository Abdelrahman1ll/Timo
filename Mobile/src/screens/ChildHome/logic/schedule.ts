import type { SnapshotData, Task } from '../../../shared/api/types';
import { addDays, diffDays, weekdayOf } from '../../../shared/domain/dates';
import { occurrencesOn, type Occurrence } from '../../../shared/domain/recurrence';

export type Entry =
  | { kind: 'task'; key: string; time: string | null; task: Occurrence }
  | { kind: 'routine'; key: string; time: string; title: string };

const COMING_LIMIT = 5;

/** The child's day in clock order: tasks and routine steps, untimed tasks last. */
export function daySchedule(data: SnapshotData, today: string): Entry[] {
  const tasks = occurrencesOn(data.tasks, today).map(
    (task): Entry => {
      const dueDate = task.date && task.dueDate
        ? addDays(task.occurrenceDate, diffDays(task.date, task.dueDate))
        : task.dueDate ?? task.date ?? task.occurrenceDate;
      return { kind: 'task', key: task.id, time: task.startTime ?? (dueDate === today ? task.dueTime : null), task };
    },
  );
  const routines = data.routines
    .filter((r) => r.isActive)
    .flatMap((r) => r.items.filter((i) => i.days.includes(weekdayOf(today))))
    .map((i): Entry => ({ kind: 'routine', key: i.id, time: i.startTime, title: i.title }));
  return [...tasks, ...routines].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
}

const assigned = (tasks: Task[]) => tasks.filter((t) => !!t.assignedMemberId);

export function parentWork(tasks: Task[], today: string) {
  const mine = assigned(tasks);
  const todays = occurrencesOn(mine, today);
  const coming = mine
    .filter((t) => t.recurrence === 'NONE' && !t.completedAt && (t.date ?? t.dueDate) !== null && (t.date ?? t.dueDate)! > today)
    .sort((a, b) => (a.date ?? a.dueDate!).localeCompare(b.date ?? b.dueDate!))
    .slice(0, COMING_LIMIT)
    .map((t): Occurrence => ({ ...t, occurrenceDate: t.date ?? t.dueDate!, completed: false }));
  return { done: todays.filter((t) => t.completed).length, count: todays.length, coming };
}
