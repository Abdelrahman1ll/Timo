import { addDays, dateRange, startOfWeek, weekdayOf } from '../../../common/time';

export interface HabitRule {
  frequency: 'DAILY' | 'WEEKLY';
  days: number[];
  targetCount: number;
  startDate: string;
}

export type Records = { localDate: string; count: number }[];

export interface HabitProgress {
  /** Progress toward the current day (DAILY) or week (WEEKLY). */
  count: number;
  target: number;
  done: boolean;
  scheduledToday: boolean;
  currentStreak: number;
  bestStreak: number;
  /** Share of closed periods in the last 30 days that met the target, 0-1. */
  completionRate: number;
}

/**
 * A streak counts consecutive scheduled periods that met the target. The period
 * still in progress extends the streak once met and never breaks it before then.
 */
export function habitProgress(habit: HabitRule, records: Records, today: string, weekStartsOn = 1): HabitProgress {
  const counts = new Map(records.map((r) => [r.localDate, r.count]));
  const weekly = habit.frequency === 'WEEKLY';
  const periodOf = (day: string) => (weekly ? startOfWeek(day, weekStartsOn) : day);
  const scheduled = (day: string) => weekly || habit.days.includes(weekdayOf(day));

  const totals = new Map<string, number>();
  for (const day of dateRange(habit.startDate, today)) {
    if (!scheduled(day)) continue;
    const period = periodOf(day);
    totals.set(period, (totals.get(period) ?? 0) + (counts.get(day) ?? 0));
  }

  const current = periodOf(today);
  let run = 0;
  let best = 0;
  for (const [period, total] of totals) {
    if (total >= habit.targetCount) run++;
    else if (period !== current) run = 0;
    best = Math.max(best, run);
  }

  const windowStart = periodOf(addDays(today, -29));
  const closed = [...totals].filter(([period]) => period >= windowStart && period !== current);
  const count = totals.get(current) ?? 0;
  const done = count >= habit.targetCount;
  const sample = done ? [...closed, [current, count] as const] : closed;

  return {
    count,
    target: habit.targetCount,
    done,
    scheduledToday: today >= habit.startDate && scheduled(today),
    currentStreak: run,
    bestStreak: best,
    completionRate: sample.length ? sample.filter(([, total]) => total >= habit.targetCount).length / sample.length : 0,
  };
}
