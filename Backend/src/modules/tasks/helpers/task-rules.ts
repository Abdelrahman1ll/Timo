import { BadRequestException } from '@nestjs/common';
import { compareLocalDateTimes } from '../../../common/time';

export interface TaskSchedule {
  date: string | null;
  dueDate: string | null;
  startTime: string | null;
  dueTime: string | null;
  recurrence: string;
  recurrenceDays: number[];
  recurrenceEnd: string | null;
  /** The task this one waits for, if any. */
  afterTaskId?: string | null;
}

/** Invariants that span several fields, checked against the merged result of an edit. */
export function assertSchedule(task: TaskSchedule, reminderCount: number) {
  const fail = (message: string) => {
    throw new BadRequestException(message);
  };
  if (task.afterTaskId && (task.date || task.dueDate || task.startTime || task.dueTime || task.recurrence !== 'NONE' || reminderCount > 0)) {
    fail('A task that waits for another has no date, time, repeat or reminder of its own');
  }
  if (!task.date && task.startTime) fail('A start time needs a start date');
  if (!task.dueDate && task.dueTime) fail('A due time needs a due date');
  if (task.recurrence !== 'NONE' && !task.date) fail('A repeating task needs a start date');
  if (task.recurrence === 'CUSTOM' && !task.recurrenceDays.length) fail('Choose at least one day to repeat on');
  if (task.recurrenceEnd && task.date && task.recurrenceEnd < task.date) fail('Repeat end is before the start date');
  if (task.date && task.dueDate && task.dueDate < task.date) fail('Due date and time must be after the start date and time');
  if (
    task.date &&
    task.dueDate &&
    task.startTime &&
    task.dueTime &&
    compareLocalDateTimes(task.date, task.startTime, task.dueDate, task.dueTime) >= 0
  ) {
    fail('Due date and time must be after the start date and time');
  }
  if (reminderCount > 0 && !((task.date && task.startTime) || (task.dueDate && task.dueTime))) {
    fail('Reminders need a start or due date and time');
  }
}
