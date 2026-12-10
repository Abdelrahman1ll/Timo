import type { SnapshotData } from '../api/types';
import { addDays, dateRange, diffDays, localInstant, toLocalDate, weekdayOf } from '../domain/dates';
import { habitProgress } from '../domain/progress';
import { occursOn } from '../domain/recurrence';

export type Channel = 'reminders' | 'alarms';

export interface PlannedNotification {
  /** Stable per occurrence, so re-planning replaces instead of duplicating. */
  key: string;
  type: 'TASK' | 'ROUTINE' | 'HABIT' | 'ALARM';
  title: string;
  body: string;
  /** What is read aloud after the notification sound. */
  speech: string;
  fireAt: number;
  channel: Channel;
  sourceId: string;
  reminderId?: string;
  /** A parent's alarm: it rings with sound whatever the child's own settings say. */
  urgent?: boolean;
}

export interface PlanTexts {
  task: string;
  taskNow: string;
  routine: string;
  habit: string;
  /** Spoken sentences; without them only the title is read. */
  speakNow?: string;
  speakSoon?: string;
}

/** The words of this language, for every place that plans notifications. */
export const planTexts = (t: (key: string) => string): PlanTexts => ({
  task: t('common:reminder.task'),
  taskNow: t('common:reminder.now'),
  routine: t('common:reminder.routine'),
  habit: t('common:reminder.habit'),
  speakNow: t('common:reminder.speakNow'),
  speakSoon: t('common:reminder.speakSoon'),
});

const sentence = (template: string | undefined, title: string, minutes = 0, time = '') =>
  (template ?? '{title}').replace('{title}', title).replace('{minutes}', String(minutes)).replace('{time}', time);

/** iOS keeps at most 64 pending local notifications; leave room for focus alerts. */
export const MAX_PENDING = 60;
const HORIZON_DAYS = 14;

/** The rings still ahead of a parent's alarms, so they sound without a connection. */
function parentAlarms(data: SnapshotData, texts: PlanTexts): PlannedNotification[] {
  return (data.alarms ?? []).flatMap((alarm) => {
    if (!alarm.nextAt) return [];
    const task = data.tasks.find((t) => t.id === alarm.taskId);
    const rings = alarm.repeatMinutes ? alarm.maxSends - alarm.sendCount : 1;
    return Array.from({ length: rings }, (_, i): PlannedNotification => ({
      key: `alarm:${alarm.id}:${alarm.sendCount + i}`,
      type: 'ALARM',
      title: alarm.title,
      body: alarm.body,
      speech: sentence(texts.speakNow, alarm.title),
      fireAt: Date.parse(alarm.nextAt!) + i * (alarm.repeatMinutes ?? 0) * 60_000,
      channel: 'alarms',
      sourceId: alarm.id,
      urgent: true,
    })).filter((ring) => {
      if (!task) return true;
      if (task.recurrence === 'NONE') return !task.completedAt;
      const day = toLocalDate(new Date(ring.fireAt));
      return !task.completions.some((c) => c.localDate === day && !c.skipped);
    });
  });
}

const upcoming = (plan: PlannedNotification[], now: Date) =>
  plan
    .filter((n) => n.fireAt > now.getTime())
    .sort((a, b) => a.fireAt - b.fireAt)
    .slice(0, MAX_PENDING);

/** Pure: the local notifications that should be pending, soonest first. */
export function planNotifications(
  data: SnapshotData,
  snoozes: Record<string, { fireAt: string; title: string }>,
  texts: PlanTexts,
  now = new Date(),
): PlannedNotification[] {
  const { settings } = data;
  const alarms = parentAlarms(data, texts);
  if (!settings.notificationsEnabled) return upcoming(alarms, now);
  const today = toLocalDate(now);
  const days = dateRange(today, addDays(today, HORIZON_DAYS));
  const plan: PlannedNotification[] = [...alarms];

  if (settings.taskReminders) {
    for (const task of data.tasks) {
      const time = task.startTime ?? task.dueTime;
      const startDate = task.date ?? task.dueDate;
      if (!time || !startDate || task.completedAt) continue;
      const dueDateOffset = !task.startTime && task.date && task.dueDate ? diffDays(task.date, task.dueDate) : 0;
      for (const reminder of task.reminders) {
        const base = {
          type: 'TASK' as const,
          title: task.title,
          channel: reminder.isAlarm ? ('alarms' as const) : ('reminders' as const),
          sourceId: task.id,
          reminderId: reminder.id,
        };
        const body = reminder.offsetMinutes ? texts.task.replace('{time}', time) : texts.taskNow;
        const speech = sentence(reminder.offsetMinutes ? texts.speakSoon : texts.speakNow, task.title, reminder.offsetMinutes, time);
        const ahead = Math.ceil(reminder.offsetMinutes / 1440);
        const occurrenceFrom = addDays(today, -dueDateOffset);
        const occurrenceTo = addDays(today, HORIZON_DAYS + ahead - dueDateOffset);
        for (const day of dateRange(occurrenceFrom, occurrenceTo)) {
          if (!occursOn(task, day) || task.completions.some((c) => c.localDate === day)) continue;
          const reminderDate = !task.startTime && task.date ? addDays(day, dueDateOffset) : day;
          const fireAt = localInstant(reminderDate, time).getTime() - reminder.offsetMinutes * 60_000;
          plan.push({ ...base, key: `task:${reminder.id}:${day}`, body, speech, fireAt });
        }
        if (reminder.snoozedUntil) {
          const again = sentence(texts.speakNow, task.title);
          plan.push({ ...base, key: `snooze:${reminder.id}`, body: texts.taskNow, speech: again, fireAt: Date.parse(reminder.snoozedUntil) });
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
            speech: sentence(item.reminderOffset ? texts.speakSoon : texts.speakNow, item.title, item.reminderOffset, item.startTime),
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
          speech: sentence(texts.speakNow, habit.title),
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
      speech: sentence(texts.speakNow, snooze.title),
      fireAt: Date.parse(snooze.fireAt),
      channel: 'reminders',
      sourceId: key,
    });
  }

  return upcoming(plan, now);
}
