import { alarmBody, completedSince, taskDone } from './alarm-text';

const task = { title: 'Homework', description: 'Page 4', date: '2026-12-05', dueTime: '18:00', recurrence: 'NONE' as const, completedAt: null, completions: [] };

describe('alarm text', () => {
  it('shows the message and the task details', () => {
    expect(alarmBody({ title: 'Now', message: 'Hurry', task }, 'en')).toBe('Hurry\nHomework\nDue 2026-12-05 18:00\nPage 4');
    expect(alarmBody({ title: 'Dinner', message: null }, 'ar')).toBe('من ولي أمرك');
  });

  it('knows whether the task still needs a reminder', () => {
    const now = new Date('2026-12-05T10:00:00Z');
    expect(taskDone(task, 'UTC', now)).toBe(false);
    expect(taskDone({ ...task, completedAt: now }, 'UTC', now)).toBe(true);
    const daily = { ...task, recurrence: 'DAILY' as const, completions: [{ localDate: '2026-12-05', skipped: false, completedAt: now }] };
    expect(taskDone(daily as never, 'UTC', now)).toBe(true);
    expect(taskDone(null, 'UTC', now)).toBe(false);
  });

  it('tells a completion after the reminder from one before it', () => {
    const done = { ...task, completedAt: new Date('2026-12-05T10:00:00Z') };
    expect(completedSince(done, new Date('2026-12-05T09:00:00Z'))).toBe(true);
    expect(completedSince(done, new Date('2026-12-05T11:00:00Z'))).toBe(false);
    expect(completedSince(done, null)).toBe(false);
  });
});
