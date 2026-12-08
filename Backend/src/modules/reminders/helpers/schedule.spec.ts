import { buildReminders } from './schedule';

const task = {
  id: 't1', title: 'Report', date: '2026-06-10', dueDate: '2026-06-10', startTime: '09:00', dueTime: null, completedAt: null,
  recurrence: 'NONE' as const, recurrenceDays: [], recurrenceEnd: null, completions: [],
  reminders: [{ id: 'r1', offsetMinutes: 1440, isAlarm: false, snoozedUntil: null }],
};
const none = { tasks: [], routineItems: [], habits: [] };

describe('buildReminders', () => {
  it('finds reminders that fire days before the task', () => {
    const [reminder] = buildReminders({ ...none, tasks: [task] }, 'Africa/Cairo', '2026-06-09', '2026-06-09');
    expect(reminder).toMatchObject({ key: 'task:r1:2026-06-10', fireAt: '2026-06-09T06:00:00.000Z' });
  });

  it('schedules due-time reminders on the independent due date', () => {
    const overnight = {
      ...task,
      date: '2026-06-10',
      dueDate: '2026-06-11',
      startTime: null,
      dueTime: '04:00',
      reminders: [{ ...task.reminders[0], offsetMinutes: 0 }],
    };
    const [reminder] = buildReminders({ ...none, tasks: [overnight] }, 'UTC', '2026-06-11', '2026-06-11');
    expect(reminder).toMatchObject({ key: 'task:r1:2026-06-10', fireAt: '2026-06-11T04:00:00.000Z' });
  });

  it('skips completed tasks', () => {
    const done = { ...task, completedAt: new Date() };
    expect(buildReminders({ ...none, tasks: [done] }, 'UTC', '2026-06-01', '2026-06-20')).toEqual([]);
  });

  it('schedules routine reminders only on their weekdays', () => {
    const routineItems = [{ id: 'i', title: 'Stretch', startTime: '07:00', days: [1], reminderOffset: 10 }];
    const result = buildReminders({ ...none, routineItems }, 'UTC', '2026-06-01', '2026-06-07');
    expect(result.map((r) => r.fireAt)).toEqual(['2026-06-01T06:50:00.000Z']);
  });

  it('skips routine items and habits already done that day', () => {
    const routineItems = [{ id: 'i', title: 'Stretch', startTime: '07:00', days: [1], reminderOffset: 0, completions: [{ localDate: '2026-06-01' }] }];
    const habits = [{ id: 'h', title: 'Read', reminderTime: '20:00', days: [1], frequency: 'DAILY' as const, startDate: '2026-06-01', targetCount: 1, records: [{ localDate: '2026-06-01', count: 1 }] }];
    expect(buildReminders({ ...none, routineItems, habits }, 'UTC', '2026-06-01', '2026-06-01')).toEqual([]);
  });
});
