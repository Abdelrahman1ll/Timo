import { assertSchedule } from './task-rules';

const base = { date: '2026-12-05', dueDate: '2026-12-05', startTime: '09:00', dueTime: null, recurrence: 'NONE', recurrenceDays: [], recurrenceEnd: null };

describe('assertSchedule', () => {
  it('accepts a consistent schedule', () => {
    expect(() => assertSchedule(base, 1)).not.toThrow();
  });

  it('accepts a task that finishes after midnight', () => {
    expect(() => assertSchedule({ ...base, dueDate: '2026-12-09', dueTime: '04:00' }, 0)).not.toThrow();
  });

  it.each([
    ['00:20', '04:30', '2026-12-09'],
    ['12:20', '16:30', '2026-12-09'],
    ['22:00', '04:30', '2026-12-10'],
  ])('accepts start %s and due %s on %s', (startTime, dueTime, dueDate) => {
    expect(() => assertSchedule({ ...base, date: '2026-12-09', startTime, dueDate, dueTime }, 0)).not.toThrow();
  });

  it('compares the complete date and time instead of comparing times alone', () => {
    expect(() => assertSchedule({ ...base, dueDate: '2026-12-04', dueTime: '22:00' }, 0)).toThrow('Due date and time');
    expect(() => assertSchedule({ ...base, dueDate: '2026-12-05', dueTime: '08:59' }, 0)).toThrow('Due date and time');
    expect(() => assertSchedule({ ...base, dueDate: '2026-12-05', dueTime: '09:00' }, 0)).toThrow('Due date and time');
    expect(() => assertSchedule({ ...base, startTime: '16:30', dueTime: '12:20' }, 0)).toThrow('Due date and time');
    expect(() => assertSchedule({ ...base, startTime: '04:30', dueTime: '04:30' }, 0)).toThrow('Due date and time');
  });

  it.each([
    [{ ...base, date: null }, 0, 'A start time needs a start date'],
    [{ ...base, dueDate: null, dueTime: '10:00' }, 0, 'A due time needs a due date'],
    [{ ...base, recurrence: 'CUSTOM' }, 0, 'Choose at least one day'],
    [{ ...base, dueDate: null, startTime: null }, 1, 'Reminders need a start or due date and time'],
    [{ ...base, startTime: null }, 1, 'Reminders need a start or due date and time'],
  ])('refuses %o', (task, reminders, message) => {
    expect(() => assertSchedule(task, reminders)).toThrow(message);
  });

  describe('a task that waits for another', () => {
    const waiting = { date: null, dueDate: null, startTime: null, dueTime: null, recurrence: 'NONE', recurrenceDays: [], recurrenceEnd: null, afterTaskId: 'p1' };

    it('needs no schedule', () => {
      expect(() => assertSchedule(waiting, 0)).not.toThrow();
    });

    it.each([
      [{ date: '2026-12-05' }, 0],
      [{ dueDate: '2026-12-05' }, 0],
      [{ recurrence: 'DAILY' }, 0],
      [{}, 1],
    ])('cannot also have %o and %i reminders', (extra, reminders) => {
      expect(() => assertSchedule({ ...waiting, ...extra }, reminders)).toThrow('waits for another');
    });
  });
});
