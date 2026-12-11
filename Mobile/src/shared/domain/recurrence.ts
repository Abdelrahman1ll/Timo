import type { Task } from '../api/types';
import { localInstant, weekdayOf } from './dates';

type Recurring = Pick<Task, 'date' | 'dueDate' | 'recurrence' | 'recurrenceDays' | 'recurrenceEnd'>;

export function occursOn(task: Recurring, day: string): boolean {
  if (task.recurrence === 'NONE') return (task.date ?? task.dueDate) === day;
  if (!task.date) return false;
  if (day < task.date || (task.recurrenceEnd && day > task.recurrenceEnd)) return false;
  switch (task.recurrence) {
    case 'DAILY':
      return true;
    case 'WEEKLY':
      return weekdayOf(day) === weekdayOf(task.date);
    case 'CUSTOM':
      return task.recurrenceDays.includes(weekdayOf(day));
    case 'MONTHLY': {
      const [y, m] = day.split('-').map(Number);
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return Number(day.slice(8)) === Math.min(Number(task.date.slice(8)), last);
    }
  }
}

export interface Occurrence extends Task {
  occurrenceDate: string;
  completed: boolean;
}

export function occurrencesOn(tasks: Task[], day: string): Occurrence[] {
  const timeFor = (task: Task) => {
    const scheduledDate = task.date ?? task.dueDate;
    const dueDate = task.dueDate ?? task.date;
    return task.startTime ?? (dueDate === scheduledDate ? task.dueTime : null) ?? '99';
  };
  return tasks
    .filter((t) => occursOn(t, day) && !t.completions.some((c) => c.localDate === day && c.skipped))
    .map((t) => ({
      ...t,
      occurrenceDate: day,
      completed:
        t.recurrence === 'NONE' ? t.completedAt !== null : t.completions.some((c) => c.localDate === day && !c.skipped),
    }))
    .sort((a, b) => timeFor(a).localeCompare(timeFor(b)));
}

/** A task with no time of its own that is still waiting for another task to be finished. */
export function isWaiting(task: Task, tasks: Task[]): boolean {
  if (!task.afterTaskId || task.completedAt) return false;
  const parent = tasks.find((t) => t.id === task.afterTaskId);
  return !!parent && !parent.completedAt;
}

export function overdueTasks(tasks: Task[], today: string, now = new Date()): Occurrence[] {
  return tasks
    .filter((t) => {
      if (t.recurrence !== 'NONE' || t.completedAt) return false;
      const dueDate = t.dueDate ?? t.date;
      if (!dueDate) return false;
      if (dueDate < today) return true;
      return dueDate === today && now.getTime() > localInstant(dueDate, t.dueTime ?? '23:59').getTime();
    })
    .map((t) => ({ ...t, occurrenceDate: t.date ?? t.dueDate!, completed: false }))
    .sort((a, b) => (a.dueDate ?? a.date ?? '').localeCompare(b.dueDate ?? b.date ?? ''));
}
