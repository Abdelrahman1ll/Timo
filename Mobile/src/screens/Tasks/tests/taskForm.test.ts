import { makeTask } from '../../../shared/testing/app';
import { emptyTask, toInput, toggleReminder, validateTask } from '../logic/taskForm';

const base = emptyTask('t', '2026-12-05');

describe('taskForm', () => {
  it('strips server-only fields', () => {
    expect(toInput(makeTask())).not.toHaveProperty('completions');
  });

  it.each([
    [{ title: '' }, 'title'],
    [{ title: 'A', date: null, startTime: '09:00' }, 'date'],
    [{ title: 'A', recurrence: 'CUSTOM' as const }, 'days'],
    [{ title: 'A', recurrenceEnd: '2026-01-01' }, 'end'],
    [{ title: 'A', dueDate: '2026-12-05', startTime: '10:00', dueTime: '09:00' }, 'order'],
    [{ title: 'A', reminders: [{ id: 'r', offsetMinutes: 0, isAlarm: false, snoozedUntil: null }] }, 'reminder'],
    [{ title: 'A' }, null],
  ])('validates %j', (patch, expected) => {
    expect(validateTask({ ...base, ...patch })).toBe(expected);
  });

  it('accepts a due time on the following day', () => {
    expect(
      validateTask({ ...base, title: 'A', startTime: '22:00', dueDate: '2026-12-06', dueTime: '04:00' }),
    ).toBeNull();
  });

  it('rejects due date-times earlier than the start date-time', () => {
    expect(validateTask({ ...base, title: 'A', dueDate: '2026-12-04', dueTime: '23:00' })).toBe('order');
    expect(validateTask({ ...base, title: 'A', dueDate: '2026-12-05', startTime: '09:00', dueTime: '08:59' })).toBe('order');
  });

  it('adds and removes a reminder', () => {
    const added = toggleReminder(base, 15, () => 'r1');
    expect(added.reminders).toHaveLength(1);
    expect(toggleReminder(added, 15, () => 'r2').reminders).toHaveLength(0);
  });
});
