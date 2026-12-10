import type { Task } from '../../../shared/api/types';
import { compareLocalDateTimes } from '../../../shared/domain/dates';
import type { TaskInput } from '../../../shared/offline/ops';

export const OFFSETS = [0, 5, 15, 60, 1440] as const;

export function toInput(task: Task): TaskInput {
  const { completedAt: _c, completions: _l, category: _g, assignedMemberId: _a, ...input } = task;
  const dueDate = Object.prototype.hasOwnProperty.call(task, 'dueDate') ? task.dueDate : task.date;
  return { ...input, dueDate };
}

export function emptyTask(id: string, date: string | null): TaskInput {
  return {
    id,
    title: '',
    description: null,
    notes: null,
    date,
    dueDate: null,
    startTime: null,
    dueTime: null,
    priority: 'MEDIUM',
    categoryId: null,
    recurrence: 'NONE',
    recurrenceDays: [],
    recurrenceEnd: null,
    reminders: [],
  };
}

export type TaskError = 'title' | 'date' | 'days' | 'order' | 'reminder' | 'end';

/** Same rules the server enforces, checked first so offline edits cannot be refused later. */
export function validateTask(task: TaskInput): TaskError | null {
  if (!task.title.trim()) return 'title';
  if ((!task.date && (task.startTime || task.recurrence !== 'NONE')) || (!task.dueDate && task.dueTime)) return 'date';
  if (task.recurrence === 'CUSTOM' && !task.recurrenceDays.length) return 'days';
  if (task.recurrenceEnd && task.date && task.recurrenceEnd < task.date) return 'end';
  if (task.date && task.dueDate && task.dueDate < task.date) return 'order';
  if (
    task.date &&
    task.dueDate &&
    task.startTime &&
    task.dueTime &&
    compareLocalDateTimes(task.date, task.startTime, task.dueDate, task.dueTime) >= 0
  ) return 'order';
  if (task.reminders.length && !((task.date && task.startTime) || (task.dueDate && task.dueTime))) return 'reminder';
  return null;
}

/**
 * Giving a task its first time also asks to be reminded at that time, so a timed
 * task is never silent by accident. Removing every time removes the reminders.
 */
export function withTime(task: TaskInput, patch: Partial<TaskInput>, newId: () => string): TaskInput {
  const next = { ...task, ...patch };
  const had = !!(task.startTime || task.dueTime);
  const has = !!(next.startTime || next.dueTime);
  if (had && !has) return { ...next, reminders: [] };
  // A due time needs a due date, which is the day of the task unless another is chosen.
  const dated = patch.dueTime && !next.dueDate ? { ...next, dueDate: next.date } : next;
  return !had && has && !dated.reminders.length ? toggleReminder(dated, 0, newId) : dated;
}

export function toggleReminder(task: TaskInput, offsetMinutes: number, newId: () => string): TaskInput {
  const exists = task.reminders.some((r) => r.offsetMinutes === offsetMinutes);
  return {
    ...task,
    reminders: exists
      ? task.reminders.filter((r) => r.offsetMinutes !== offsetMinutes)
      : [...task.reminders, { id: newId(), offsetMinutes, isAlarm: task.reminders[0]?.isAlarm ?? false, snoozedUntil: null }],
  };
}
