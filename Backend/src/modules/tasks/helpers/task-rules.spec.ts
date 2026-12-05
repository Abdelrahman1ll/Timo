import { assertSchedule } from './task-rules';

const base = { date: '2026-12-05', startTime: '09:00', dueTime: null, recurrence: 'NONE', recurrenceDays: [], recurrenceEnd: null };

describe('assertSchedule', () => {
  it('accepts a consistent schedule', () => {
    expect(() => assertSchedule(base, 1)).not.toThrow();
  });

  it.each([
    [{ ...base, date: null }, 0, 'A time needs a date'],
    [{ ...base, recurrence: 'CUSTOM' }, 0, 'Choose at least one day'],
    [{ ...base, dueTime: '08:00' }, 0, 'Due time is before start time'],
    [{ ...base, startTime: null }, 1, 'Reminders need a date'],
  ])('refuses %o', (task, reminders, message) => {
    expect(() => assertSchedule(task, reminders)).toThrow(message);
  });
});
