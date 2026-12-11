import { makeTask } from '../../../shared/testing/app';
import { emptyTask, toInput, toggleReminder, validateTask, waitableTasks, waitFor, withTime } from '../logic/taskForm';

const base = emptyTask('t', '2026-12-05');

describe('taskForm', () => {
  it('clears every time of a task that starts waiting for another', () => {
    const timed = withTime({ ...base, recurrence: 'DAILY' as const }, { startTime: '09:00' }, () => 'r');
    const waiting = waitFor(timed, 'parent');
    expect(waiting).toMatchObject({ afterTaskId: 'parent', date: null, dueDate: null, startTime: null, dueTime: null, recurrence: 'NONE', reminders: [] });
    expect(validateTask({ ...waiting, title: 'Buy' })).toBeNull();
    expect(waitFor(waiting, null).afterTaskId).toBeNull();
  });

  it('refuses a time on a task that waits', () => {
    expect(validateTask({ ...base, title: 'Buy', afterTaskId: 'p' })).toBe('after');
  });

  it('offers only open one-off tasks that do not wait on this one', () => {
    const tasks = [
      makeTask({ id: 'self' }),
      makeTask({ id: 'child', afterTaskId: 'self' }),
      makeTask({ id: 'grandchild', afterTaskId: 'child' }),
      makeTask({ id: 'done', completedAt: '2026-12-01T12:00:00Z' }),
      makeTask({ id: 'daily', recurrence: 'DAILY', date: '2026-12-01' }),
      makeTask({ id: 'parents', assignedMemberId: 'm' }),
      makeTask({ id: 'ok' }),
    ];
    expect(waitableTasks(tasks, 'self').map((t) => t.id)).toEqual(['ok']);
  });

  it('reminds at the time as soon as a task gets one, and forgets it with the time', () => {
    const timed = withTime(base, { startTime: '09:00' }, () => 'r');
    expect(timed.reminders).toEqual([{ id: 'r', offsetMinutes: 0, isAlarm: true, snoozedUntil: null }]);
    // A reminder the person removed stays removed when the time changes.
    expect(withTime({ ...timed, reminders: [] }, { startTime: '10:00' }, () => 'x').reminders).toEqual([]);
    expect(withTime(timed, { startTime: null }, () => 'x').reminders).toEqual([]);
    expect(withTime(base, { dueTime: '09:00' }, () => 'r').dueDate).toBe(base.date);
  });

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

  it.each([
    ['00:20', '04:30', '2026-12-09'],
    ['12:20', '16:30', '2026-12-09'],
    ['22:00', '04:30', '2026-12-10'],
  ])('accepts a valid 24-hour schedule from %s to %s', (startTime, dueTime, dueDate) => {
    expect(validateTask({ ...base, title: 'A', date: '2026-12-09', startTime, dueDate, dueTime })).toBeNull();
  });

  it('rejects due date-times earlier than the start date-time', () => {
    expect(validateTask({ ...base, title: 'A', dueDate: '2026-12-04', dueTime: '23:00' })).toBe('order');
    expect(validateTask({ ...base, title: 'A', dueDate: '2026-12-05', startTime: '09:00', dueTime: '08:59' })).toBe('order');
    expect(validateTask({ ...base, title: 'A', dueDate: '2026-12-05', startTime: '16:30', dueTime: '12:20' })).toBe('order');
    expect(validateTask({ ...base, title: 'A', dueDate: '2026-12-05', startTime: '04:30', dueTime: '04:30' })).toBe('order');
  });

  it('adds and removes a reminder', () => {
    const added = toggleReminder(base, 15, () => 'r1');
    expect(added.reminders).toHaveLength(1);
    expect(toggleReminder(added, 15, () => 'r2').reminders).toHaveLength(0);
  });
});
