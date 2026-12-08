import type { TaskRow } from '../../tasks/tasks.service';
import { summarize, taskStatus } from './progress';

const task = (changes: Partial<TaskRow>) =>
  ({ date: '2026-12-05', dueDate: '2026-12-05', dueTime: '18:00', recurrence: 'NONE', recurrenceDays: [], recurrenceEnd: null, completedAt: null, completions: [], ...changes }) as TaskRow;
const now = new Date('2026-12-05T17:00:00Z');

describe('taskStatus', () => {
  it('reads the due time in the child\u2019s timezone', () => {
    expect(taskStatus(task({}), 'UTC', now)).toBe('pending');
    expect(taskStatus(task({}), 'Africa/Cairo', now)).toBe('overdue');
    expect(taskStatus(task({ completedAt: now }), 'Africa/Cairo', now)).toBe('completed');
  });

  it('allows the whole day without a due time', () => {
    expect(taskStatus(task({ dueTime: null }), 'UTC', now)).toBe('pending');
    expect(taskStatus(task({ dueTime: null, date: '2026-12-04', dueDate: '2026-12-04' }), 'UTC', now)).toBe('overdue');
  });

  it('uses the independent due date for an overnight task', () => {
    const overnight = task({ date: '2026-12-05', dueDate: '2026-12-06', startTime: '22:00', dueTime: '04:00' });
    expect(taskStatus(overnight, 'UTC', new Date('2026-12-06T03:59:00Z'))).toBe('pending');
    expect(taskStatus(overnight, 'UTC', new Date('2026-12-06T04:01:00Z'))).toBe('overdue');
  });

  it('judges a repeating task by today', () => {
    const daily = { recurrence: 'DAILY' as const, date: '2026-12-01' };
    expect(taskStatus(task(daily), 'UTC', now)).toBe('pending');
    expect(taskStatus(task({ ...daily, completions: [{ localDate: '2026-12-05', skipped: false }] as TaskRow['completions'] }), 'UTC', now)).toBe('completed');
    expect(taskStatus(task({ ...daily, date: '2026-12-08' }), 'UTC', now)).toBe('scheduled');
  });

  it('leaves what is not due today out of the percentage', () => {
    expect(summarize(['completed', 'overdue', 'scheduled'])).toEqual({ completed: 1, pending: 0, overdue: 1, percentage: 50 });
    expect(summarize([]).percentage).toBe(0);
  });
});
