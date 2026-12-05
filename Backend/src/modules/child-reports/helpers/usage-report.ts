import { dateRange } from '../../../common/time';
import { allowanceFor } from '../../app-limits/helpers/limit-rules';
import { WHOLE_PHONE, type ParentalRule } from '../../restrictions/entities/parental-rule.entity';
import type { UsageRecord } from '../../usage-tracking/entities/usage-record.entity';

type Usage = Pick<UsageRecord, 'appIdentifier' | 'appName' | 'localDate' | 'durationSec' | 'launchCount'>;
type Rule = Pick<ParentalRule, 'appIdentifier' | 'appName' | 'blocked' | 'dailyMinutes' | 'dayOverrides'>;
/** A rule with the local date it was last changed. */
export type DatedRule = Rule & { since: string };

const seconds = (records: Usage[], appIdentifier: string, date: string) =>
  records
    .filter((r) => r.localDate === date && (appIdentifier === WHOLE_PHONE || r.appIdentifier === appIdentifier))
    .reduce((sum, r) => sum + r.durationSec, 0);

export interface Violation {
  date: string;
  appIdentifier: string;
  appName: string;
  blocked: boolean;
  allowanceMinutes: number;
  usedMinutes: number;
}

/**
 * Days on which usage went past a rule. Rules keep no history, so each is applied only to the
 * days after it was last changed. Blocked hours cannot be judged from daily totals.
 */
export function violations(records: Usage[], rules: DatedRule[], days: string[]): Violation[] {
  const found = rules.flatMap((rule) =>
    days
      .filter((date) => date > rule.since)
      .flatMap((date) => {
        const usedMinutes = Math.floor(seconds(records, rule.appIdentifier, date) / 60);
        const allowance = rule.blocked ? 0 : allowanceFor(rule, date);
        if (allowance === null || usedMinutes <= allowance) return [];
        return [{ date, appIdentifier: rule.appIdentifier, appName: rule.appName, blocked: rule.blocked, allowanceMinutes: allowance, usedMinutes }];
      }),
  );
  return found.sort((a, b) => b.date.localeCompare(a.date) || b.usedMinutes - a.usedMinutes);
}

/** What each rule that blocks or budgets leaves for `date`. */
export function remaining(records: Usage[], rules: Rule[], date: string) {
  return rules.flatMap((rule) => {
    const allowance = rule.blocked ? 0 : allowanceFor(rule, date);
    if (allowance === null) return [];
    const usedMinutes = Math.floor(seconds(records, rule.appIdentifier, date) / 60);
    return [
      {
        appIdentifier: rule.appIdentifier,
        appName: rule.appName,
        blocked: rule.blocked,
        allowanceMinutes: allowance,
        usedMinutes,
        remainingMinutes: Math.max(0, allowance - usedMinutes),
      },
    ];
  });
}

/** Screen time per day; null when the phone sent nothing for it, which is not the same as zero. */
export function screenByDay(records: Usage[], from: string, to: string) {
  return dateRange(from, to).map((date) => {
    const day = records.filter((r) => r.localDate === date);
    return { date, screenSec: day.length ? day.reduce((sum, r) => sum + r.durationSec, 0) : null };
  });
}

/** Every app used in the period, most time first, with its history day by day. */
export function appUsage(records: Usage[], days: string[]) {
  const apps = new Map<string, { appIdentifier: string; appName: string; durationSec: number; launches: number; daily: number[] }>();
  for (const record of records) {
    const day = days.indexOf(record.localDate);
    if (day < 0) continue;
    const app = apps.get(record.appIdentifier) ?? {
      appIdentifier: record.appIdentifier,
      appName: record.appName,
      durationSec: 0,
      launches: 0,
      daily: days.map(() => 0),
    };
    app.durationSec += record.durationSec;
    app.launches += record.launchCount;
    app.daily[day] += record.durationSec;
    apps.set(record.appIdentifier, app);
  }
  return [...apps.values()].sort((a, b) => b.durationSec - a.durationSec);
}
