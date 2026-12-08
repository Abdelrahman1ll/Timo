import type { AssignedTask, AssignedTaskInput, NewAlarm } from '../../../shared/api/types';
import { localInstant } from '../../../shared/domain/dates';
import type { TaskInput } from '../../../shared/offline/ops';
import { emptyTask } from '../../Tasks/logic/taskForm';

export const fromAssigned = (task: AssignedTask): TaskInput => ({
  ...emptyTask(task.id, task.date),
  title: task.title,
  description: task.description,
  dueDate: Object.prototype.hasOwnProperty.call(task, 'dueDate') ? task.dueDate : task.date,
  startTime: task.startTime ?? null,
  dueTime: task.dueTime,
  priority: task.priority,
  recurrence: task.recurrence,
  recurrenceDays: task.recurrenceDays,
  recurrenceEnd: task.recurrenceEnd,
  reminders: task.reminders.map((r) => ({ ...r, snoozedUntil: null })),
});

/** Only what the server lets a parent set. */
export const toAssigned = (task: TaskInput & { date: string }): AssignedTaskInput => ({
  title: task.title.trim(),
  description: task.description,
  date: task.date,
  dueDate: task.dueDate,
  startTime: task.startTime,
  dueTime: task.dueTime,
  priority: task.priority,
  recurrence: task.recurrence,
  recurrenceDays: task.recurrenceDays,
  recurrenceEnd: task.recurrenceEnd,
  reminders: task.reminders.map(({ offsetMinutes, isAlarm }) => ({ offsetMinutes, isAlarm })),
});

export const REPEATS = [0, 10, 30, 60] as const;

export interface AlarmDraft {
  title: string;
  message: string;
  taskId: string | null;
  later: boolean;
  date: string | null;
  time: string | null;
  repeatMinutes: number;
}

export const emptyAlarm = (today: string, task?: { id: string; title: string }): AlarmDraft => ({
  title: task?.title ?? '',
  message: '',
  taskId: task?.id ?? null,
  later: false,
  date: today,
  time: null,
  repeatMinutes: 0,
});

export type AlarmError = 'title' | 'time' | 'past';

export function toAlarm(draft: AlarmDraft, now = new Date()): { alarm: NewAlarm } | { error: AlarmError } {
  const title = draft.title.trim();
  if (!title) return { error: 'title' };
  let fireAt: string | undefined;
  if (draft.later) {
    if (!draft.date || !draft.time) return { error: 'time' };
    const at = localInstant(draft.date, draft.time);
    if (at.getTime() <= now.getTime()) return { error: 'past' };
    fireAt = at.toISOString();
  }
  return {
    alarm: {
      title: title.slice(0, 120),
      message: draft.message.trim() || null,
      taskId: draft.taskId,
      ...(fireAt ? { fireAt } : {}),
      // Only a task can tell when repeating should stop.
      repeatMinutes: draft.taskId && draft.repeatMinutes ? draft.repeatMinutes : null,
    },
  };
}
