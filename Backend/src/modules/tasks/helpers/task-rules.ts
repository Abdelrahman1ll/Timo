import { BadRequestException } from '@nestjs/common';

export interface TaskSchedule {
  date: string | null;
  startTime: string | null;
  dueTime: string | null;
  recurrence: string;
  recurrenceDays: number[];
  recurrenceEnd: string | null;
}

/** Invariants that span several fields, checked against the merged result of an edit. */
export function assertSchedule(task: TaskSchedule, reminderCount: number) {
  const fail = (message: string) => {
    throw new BadRequestException(message);
  };
  if (!task.date && (task.startTime || task.dueTime)) fail('A time needs a date');
  if (task.recurrence !== 'NONE' && !task.date) fail('A repeating task needs a start date');
  if (task.recurrence === 'CUSTOM' && !task.recurrenceDays.length) fail('Choose at least one day to repeat on');
  if (task.recurrenceEnd && task.date && task.recurrenceEnd < task.date) fail('Repeat end is before the start date');
  if (task.startTime && task.dueTime && task.dueTime < task.startTime) fail('Due time is before start time');
  if (reminderCount > 0 && !(task.date && (task.startTime || task.dueTime))) {
    fail('Reminders need a date and a start or due time');
  }
}
