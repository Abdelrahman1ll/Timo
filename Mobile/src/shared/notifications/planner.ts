import type { SnapshotData } from '../api/types';
import { addDays, dateRange, localInstant, toLocalDate, weekdayOf } from '../domain/dates';
import { habitProgress } from '../domain/progress';
import { occursOn } from '../domain/recurrence';

export type Channel = 'reminders' | 'alarms';

export interface PlannedNotification {
  /** Stable per occurrence, so re-planning replaces instead of duplicating. */
  key: string;
  type: 'TASK' | 'ROUTINE' | 'HABIT';
  title: string;
  body: string;
  fireAt: number;
  channel: Channel;
  sourceId: string;
  reminderId?: string;
}

export interface PlanTexts {
  task: string;
  taskNow: string;
  routine: string;
  habit: string;
}

/** iOS keeps at most 64 pending local notifications; leave room for focus alerts. */
export const MAX_PENDING = 60;
const HORIZON_DAYS = 14;

/** Pure: the local notifications that should be pending, soonest first. */
export function planNotifications(
  data: SnapshotData,
  snoozes: Record<string, { fireAt: string; title: string }>,
  texts: PlanTexts,
  now = new Date(),
): PlannedNotification[] {
  const { settings } = data;
  if (!settings.notificationsEnabled) return [];
  const today = toLocalDate(now);
  const days = dateRange(today, addDays(today, HORIZON_DAYS));
  const plan: PlannedNotification[] = [];

  if (settings.taskReminders) {
    for (const task of data.tasks) {
      const time = task.startTime ?? task.dueTime;
      if (!time || !task.date || task.completedAt) continue;
      for (const reminder of task.reminders) {
        const base = {
          type: 'TASK' as const,
          title: task.title,
          channel: reminder.isAlarm ? ('alarms' as const) : ('reminders' as const),
          sourceId: task.id,
          reminderId: reminder.id,
        };
        const body = reminder.offsetMinutes ? texts.task.replace('{time}', time) : texts.taskNow;
        const ahead = Math.ceil(reminder.offsetMinutes / 1440);
        for (const day of dateRange(today, addDays(today, HORIZON_DAYS + ahead))) {
          if (!occursOn(task, day) || task.completions.some((c) => c.localDate === day)) continue;
          const fireAt = localInstant(day, time).getTime() - reminder.offsetMinutes * 60_000;
          plan.push({ ...base, key: `task:${reminder.id}:${day}`, body, fireAt });
        }
        if (reminder.snoozedUntil) {
          plan.push({ ...base, key: `snooze:${reminder.id}`, body: texts.taskNow, fireAt: Date.parse(reminder.snoozedUntil) });
        }
      }
    }
  }

  for (const day of days) {
    if (settings.routineReminders) {
      for (const routine of data.routines.filter((r) => r.isActive)) {
        for (const item of routine.items) {
          if (item.reminderOffset === null || !item.days.includes(weekdayOf(day))) continue;
          if (item.completions.some((c) => c.localDate === day)) continue;
          plan.push({
            key: `routine:${item.id}:${day}`,
            type: 'ROUTINE',
            title: item.title,
            body: texts.routine.replace('{time}', item.startTime),
            fireAt: localInstant(day, item.startTime).getTime() - item.reminderOffset * 60_000,
            channel: 'reminders',
            sourceId: item.id,
          });
        }
      }
    }
    if (settings.habitReminders) {
      for (const habit of data.habits) {
        if (!habit.reminderTime) continue;
        const progress = habitProgress(habit, day, settings.weekStartsOn);
        if (!progress.scheduledToday || progress.done) continue;
        plan.push({
          key: `habit:${habit.id}:${day}`,
          type: 'HABIT',
          title: habit.title,
          body: texts.habit,
          fireAt: localInstant(day, habit.reminderTime).getTime(),
          channel: 'reminders',
          sourceId: habit.id,
        });
      }
    }
  }

  for (const [key, snooze] of Object.entries(snoozes)) {
    plan.push({
      key: `later:${key}`,
      type: key.startsWith('habit') ? 'HABIT' : 'ROUTINE',
      title: snooze.title,
      body: texts.taskNow,
      fireAt: Date.parse(snooze.fireAt),
      channel: 'reminders',
      sourceId: key,
    });
  }

  return plan
    .filter((n) => n.fireAt > now.getTime())
    .sort((a, b) => a.fireAt - b.fireAt)
    .slice(0, MAX_PENDING);
}
