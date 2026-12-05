import type { Task } from '../../../shared/api/types';
import type { TaskInput } from '../../../shared/offline/ops';

export const OFFSETS = [0, 5, 15, 60, 1440] as const;

export function toInput(task: Task): TaskInput {
  const { completedAt: _c, completions: _l, category: _g, assignedMemberId: _a, ...input } = task;
  return input;
}

export function emptyTask(id: string, date: string | null): TaskInput {
  return {
    id,
    title: '',
    description: null,
    notes: null,
    date,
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
  if (!task.date && (task.startTime || task.dueTime || task.recurrence !== 'NONE')) return 'date';
  if (task.recurrence === 'CUSTOM' && !task.recurrenceDays.length) return 'days';
  if (task.recurrenceEnd && task.date && task.recurrenceEnd < task.date) return 'end';
  if (task.startTime && task.dueTime && task.dueTime < task.startTime) return 'order';
  if (task.reminders.length && !(task.date && (task.startTime || task.dueTime))) return 'reminder';
  return null;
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
