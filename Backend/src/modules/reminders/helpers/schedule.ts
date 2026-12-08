import { occursOn, type Recurring } from '../../../common/recurrence';
import { addDays, dateRange, diffDays, weekdayOf, zonedToUtc } from '../../../common/time';
import { habitProgress } from '../../habits/helpers/streaks';

export interface UpcomingReminder {
  /** Stable per occurrence; devices use it as the local notification identifier. */
  key: string;
  type: 'TASK' | 'ROUTINE' | 'HABIT';
  sourceId: string;
  title: string;
  fireAt: string;
  isAlarm: boolean;
  /** Local time of the thing being reminded about. */
  time: string;
  offsetMinutes: number;
  reminderId?: string;
}

export interface ReminderSources {
  tasks: (Recurring & {
    id: string;
    title: string;
    dueDate: string | null;
    startTime: string | null;
    dueTime: string | null;
    completedAt: Date | null;
    completions: { localDate: string }[];
    reminders: { id: string; offsetMinutes: number; isAlarm: boolean; snoozedUntil: Date | null }[];
  })[];
  routineItems: {
    id: string;
    title: string;
    startTime: string;
    days: number[];
    reminderOffset: number | null;
    completions?: { localDate: string }[];
  }[];
  habits: {
    id: string;
    title: string;
    reminderTime: string | null;
    days: number[];
    frequency: 'DAILY' | 'WEEKLY';
    startDate: string;
    targetCount?: number;
    records?: { localDate: string; count: number }[];
  }[];
}

export function buildReminders(
  sources: ReminderSources,
  timezone: string,
  from: string,
  to: string,
  weekStartsOn = 1,
): UpcomingReminder[] {
  const result: UpcomingReminder[] = [];
  const at = (date: string, time: string, offsetMinutes: number) =>
    new Date(zonedToUtc(date, time, timezone).getTime() - offsetMinutes * 60_000).toISOString();

  // Reminders can fire days before their occurrence, so look ahead by the largest offset.
  const maxOffset = Math.max(0, ...sources.tasks.flatMap((t) => t.reminders.map((r) => r.offsetMinutes)));
  const reminderLookahead = Math.ceil(maxOffset / 1440);
  const inRange = (iso: string) =>
    iso >= zonedToUtc(from, '00:00', timezone).toISOString() &&
    iso < zonedToUtc(addDays(to, 1), '00:00', timezone).toISOString();

  for (const task of sources.tasks) {
    const time = task.startTime ?? task.dueTime;
    const startDate = task.date ?? task.dueDate;
    if (!time || !startDate || task.completedAt) continue;
    const dueDateOffset = !task.startTime && task.date && task.dueDate ? diffDays(task.date, task.dueDate) : 0;
    const occurrenceFrom = addDays(from, -dueDateOffset);
    const occurrenceTo = addDays(to, reminderLookahead - dueDateOffset);
    for (const day of dateRange(occurrenceFrom, occurrenceTo)) {
      if (!occursOn(task, day) || task.completions.some((c) => c.localDate === day)) continue;
      const reminderDate = !task.startTime && task.date ? addDays(day, dueDateOffset) : day;
      for (const reminder of task.reminders) {
        const fireAt = at(reminderDate, time, reminder.offsetMinutes);
        if (!inRange(fireAt)) continue;
        result.push({
          key: `task:${reminder.id}:${day}`,
          type: 'TASK',
          sourceId: task.id,
          title: task.title,
          fireAt,
          isAlarm: reminder.isAlarm,
          time,
          offsetMinutes: reminder.offsetMinutes,
          reminderId: reminder.id,
        });
      }
    }
    for (const reminder of task.reminders) {
      const snoozed = reminder.snoozedUntil?.toISOString();
      if (snoozed && inRange(snoozed)) {
        result.push({
          key: `snooze:${reminder.id}`,
          type: 'TASK',
          sourceId: task.id,
          title: task.title,
          fireAt: snoozed,
          isAlarm: reminder.isAlarm,
          time,
          offsetMinutes: 0,
          reminderId: reminder.id,
        });
      }
    }
  }

  for (const day of dateRange(from, to)) {
    for (const item of sources.routineItems) {
      if (item.reminderOffset === null || !item.days.includes(weekdayOf(day))) continue;
      if (item.completions?.some((c) => c.localDate === day)) continue;
      const fireAt = at(day, item.startTime, item.reminderOffset);
      result.push({
        key: `routine:${item.id}:${day}`,
        type: 'ROUTINE',
        sourceId: item.id,
        title: item.title,
        fireAt,
        isAlarm: false,
        time: item.startTime,
        offsetMinutes: item.reminderOffset,
      });
    }
    for (const habit of sources.habits) {
      if (!habit.reminderTime || day < habit.startDate) continue;
      if (habit.frequency === 'DAILY' && !habit.days.includes(weekdayOf(day))) continue;
      const rule = { ...habit, targetCount: habit.targetCount ?? 1 };
      if (habitProgress(rule, habit.records ?? [], day, weekStartsOn).done) continue;
      result.push({
        key: `habit:${habit.id}:${day}`,
        type: 'HABIT',
        sourceId: habit.id,
        title: habit.title,
        fireAt: at(day, habit.reminderTime, 0),
        isAlarm: false,
        time: habit.reminderTime,
        offsetMinutes: 0,
      });
    }
  }
  return result.sort((a, b) => a.fireAt.localeCompare(b.fireAt));
}
