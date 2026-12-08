import { occursOn } from '../../../common/recurrence';
import { addDays, diffDays, todayIn, zonedToUtc } from '../../../common/time';
import type { TaskRow } from '../../tasks/tasks.service';

/** `scheduled`: a repeating task with nothing to do today. */
export type TaskStatus = 'completed' | 'pending' | 'overdue' | 'scheduled';

export function taskStatus(task: TaskRow, timezone: string, now = new Date()): TaskStatus {
  let day = task.date;
  if (task.recurrence === 'NONE') {
    if (task.completedAt) return 'completed';
    day ??= task.dueDate;
  } else {
    day = todayIn(timezone, now);
    if (!occursOn(task, day)) return 'scheduled';
    const completion = task.completions.find((c) => c.localDate === day);
    if (completion) return completion.skipped ? 'scheduled' : 'completed';
  }
  if (!day) return 'pending';
  const dueDate =
    task.recurrence === 'NONE'
      ? task.dueDate ?? day
      : task.dueDate && task.date
        ? addDays(day, diffDays(task.date, task.dueDate))
        : day;
  // Without a due time the whole day is allowed.
  return now.getTime() > zonedToUtc(dueDate, task.dueTime ?? '23:59', timezone).getTime() ? 'overdue' : 'pending';
}

export function summarize(statuses: TaskStatus[]) {
  const count = (wanted: TaskStatus) => statuses.filter((status) => status === wanted).length;
  const completed = count('completed');
  const pending = count('pending');
  const overdue = count('overdue');
  const total = completed + pending + overdue;
  return { completed, pending, overdue, percentage: total ? Math.round((completed / total) * 100) : 0 };
}
