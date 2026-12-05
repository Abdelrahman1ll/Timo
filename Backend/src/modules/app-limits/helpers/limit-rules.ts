import { weekdayOf } from '../../../common/time';

export interface LimitAllowance {
  dailyMinutes: number | null;
  dayOverrides: unknown;
}

/** Minutes allowed on `date`, or null when the rule sets no time budget that day. */
export function allowanceFor(limit: LimitAllowance, date: string): number | null {
  const overrides = (limit.dayOverrides ?? {}) as Record<string, number>;
  return overrides[String(weekdayOf(date))] ?? limit.dailyMinutes;
}
