import type { Task } from '../api/types';
import { weekdayOf } from './dates';

type Recurring = Pick<Task, 'date' | 'recurrence' | 'recurrenceDays' | 'recurrenceEnd'>;

export function occursOn(task: Recurring, day: string): boolean {
  if (!task.date) return false;
  if (task.recurrence === 'NONE') return task.date === day;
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
  return tasks
    .filter((t) => occursOn(t, day) && !t.completions.some((c) => c.localDate === day && c.skipped))
    .map((t) => ({
      ...t,
      occurrenceDate: day,
      completed:
        t.recurrence === 'NONE' ? t.completedAt !== null : t.completions.some((c) => c.localDate === day && !c.skipped),
    }))
    .sort((a, b) => (a.startTime ?? a.dueTime ?? '99').localeCompare(b.startTime ?? b.dueTime ?? '99'));
}

export function overdueTasks(tasks: Task[], today: string): Occurrence[] {
  return tasks
    .filter((t) => t.recurrence === 'NONE' && !t.completedAt && t.date !== null && t.date < today)
    .map((t) => ({ ...t, occurrenceDate: t.date!, completed: false }))
    .sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate));
}
