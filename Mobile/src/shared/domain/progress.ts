import type { Habit } from '../api/types';
import { addDays, dateRange, startOfWeek, weekdayOf } from './dates';

type Rule = Pick<Habit, 'frequency' | 'days' | 'targetCount' | 'startDate' | 'records'>;

export interface HabitProgress {
  count: number;
  target: number;
  done: boolean;
  scheduledToday: boolean;
  currentStreak: number;
  bestStreak: number;
}

/**
 * Same streak rule as the server: the period in progress extends a streak once met
 * and never breaks it before then. Offline, history is limited to the synced window.
 */
export function habitProgress(habit: Rule, today: string, weekStartsOn = 1): HabitProgress {
  const counts = new Map(habit.records.map((r) => [r.localDate, r.count]));
  const weekly = habit.frequency === 'WEEKLY';
  const periodOf = (day: string) => (weekly ? startOfWeek(day, weekStartsOn) : day);
  const scheduled = (day: string) => weekly || habit.days.includes(weekdayOf(day));
  const earliest = addDays(today, -35);
  const from = habit.startDate > earliest ? habit.startDate : earliest;

  const totals = new Map<string, number>();
  for (const day of dateRange(from, today)) {
    if (!scheduled(day)) continue;
    totals.set(periodOf(day), (totals.get(periodOf(day)) ?? 0) + (counts.get(day) ?? 0));
  }

  const current = periodOf(today);
  let run = 0;
  let best = 0;
  for (const [period, total] of totals) {
    if (total >= habit.targetCount) run++;
    else if (period !== current) run = 0;
    best = Math.max(best, run);
  }
  const count = totals.get(current) ?? 0;
  return {
    count,
    target: habit.targetCount,
    done: count >= habit.targetCount,
    scheduledToday: today >= habit.startDate && scheduled(today),
    currentStreak: run,
    bestStreak: best,
  };
}
