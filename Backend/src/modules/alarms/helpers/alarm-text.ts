import { todayIn } from '../../../common/time';
import type { Task } from '../../tasks/entities/task.entity';
import type { ParentAlarm } from '../entities/parent-alarm.entity';

type AlarmTask = Pick<Task, 'title' | 'description' | 'date' | 'dueTime' | 'recurrence' | 'completedAt' | 'completions'>;

const TEXTS = {
  en: { due: 'Due {when}', from: 'From your parent' },
  ar: { due: 'الموعد {when}', from: 'من ولي أمرك' },
};

/** The notification text: the parent's message and the details of the task it is about. */
export function alarmBody(alarm: Pick<ParentAlarm, 'title' | 'message'> & { task?: AlarmTask | null }, language: string) {
  const texts = language === 'ar' ? TEXTS.ar : TEXTS.en;
  const { task } = alarm;
  const when = task ? [task.recurrence === 'NONE' ? task.date : null, task.dueTime].filter(Boolean).join(' ') : '';
  const lines = [
    alarm.message,
    task && task.title !== alarm.title ? task.title : null,
    when ? texts.due.replace('{when}', when) : null,
    task?.description,
  ].filter(Boolean);
  return lines.join('\n') || texts.from;
}

/** Whether there is nothing left to remind about today. */
export function taskDone(task: AlarmTask | null | undefined, timezone: string, now: Date) {
  if (!task) return false;
  if (task.recurrence === 'NONE') return task.completedAt !== null;
  const today = todayIn(timezone, now);
  return !!task.completions?.some((c) => c.localDate === today && !c.skipped);
}

export function completedSince(task: AlarmTask | null | undefined, since: Date | null) {
  if (!task || !since) return false;
  if (task.recurrence === 'NONE') return !!task.completedAt && task.completedAt >= since;
  return !!task.completions?.some((c) => !c.skipped && c.completedAt >= since);
}
