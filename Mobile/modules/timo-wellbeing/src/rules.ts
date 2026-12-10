import type { SnapshotData } from '../../../src/shared/api/types';
import { limitTarget } from '../../../src/shared/domain/limits';

export interface NativeStrings {
  blockedTitle: string;
  limitBody: string;
  scheduleBody: string;
  focusBody: string;
  goHome: string;
  allowMore: string;
  warningTitle: string;
  warningBody: string;
  reachedTitle: string;
  monitorTitle: string;
  monitorBody: string;
  wholePhone: string;
  /** The screen that covers the whole phone once its time is used up. */
  lockTitle: string;
  lockBody: string;
  lockUnlock: string;
  lockCall: string;
}

export interface NativeRules {
  warnPercent: number;
  notifyWarnings: boolean;
  strings: NativeStrings;
  rules: {
    limitId: string;
    name: string;
    packages: string[];
    /** Minutes per ISO weekday; a missing day has no time budget. */
    minutes: Record<string, number>;
    windows: { days: number[]; start: number; end: number }[];
    allowExceptions: boolean;
    exceptionMinutes: number;
    maxExceptionsPerDay: number;
    exceptions: { clientId: string; localDate: string; expiresAt: number }[];
  }[];
  focus: { endsAt: number; packages: string[] } | null;
}

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toWindows = (windows: { days: number[]; start: string; end: string }[] | null) =>
  (windows ?? []).map((w) => ({ days: w.days, start: toMinutes(w.start), end: toMinutes(w.end) }));
const ALWAYS = { days: [1, 2, 3, 4, 5, 6, 7], start: 0, end: 24 * 60 };

function budgets(dailyMinutes: number | null, overrides: Record<string, number> | null) {
  const minutes: Record<string, number> = {};
  for (let day = 1; day <= 7; day++) {
    const value = overrides?.[String(day)] ?? dailyMinutes;
    if (value !== null && value !== undefined) minutes[String(day)] = value;
  }
  return minutes;
}

/** A parent's rules: no temporary access, and "blocked" is a window that never closes. */
function parentalRules(data: SnapshotData, strings: NativeStrings): NativeRules['rules'] {
  // Data saved before parental rules existed has none.
  return (data.restrictions ?? []).map((rule) => ({
    limitId: `parent:${rule.id}`,
    name: rule.appIdentifier === '*' ? strings.wholePhone : rule.appName,
    packages: [rule.appIdentifier],
    minutes: rule.blocked ? {} : budgets(rule.dailyMinutes, rule.dayOverrides),
    windows: rule.blocked ? [ALWAYS] : toWindows(rule.blockWindows),
    allowExceptions: !rule.blocked && !!rule.allowExceptions,
    exceptionMinutes: rule.exceptionMinutes ?? 5,
    maxExceptionsPerDay: rule.maxExceptionsPerDay ?? 3,
    exceptions: [],
  }));
}

export function buildRules(
  data: SnapshotData,
  focus: { phase: 'focus' | 'break'; endsAt: number; blockedApps: string[] } | null,
  strings: NativeStrings,
  now = Date.now(),
): NativeRules {
  const rules = data.limits
    .filter((limit) => limit.isEnabled)
    .map((limit) => {
      const target = limitTarget(data, limit);
      return {
        limitId: limit.id,
        name: target.name,
        packages: target.identifiers,
        minutes: budgets(limit.dailyMinutes, limit.dayOverrides),
        windows: toWindows(limit.blockWindows),
        allowExceptions: limit.allowExceptions,
        exceptionMinutes: limit.exceptionMinutes,
        maxExceptionsPerDay: limit.maxExceptionsPerDay,
        exceptions: limit.exceptions.map((e) => ({
          clientId: e.clientId,
          localDate: e.localDate,
          expiresAt: Date.parse(e.expiresAt),
        })),
      };
    })
    .filter((rule) => rule.packages.length > 0);

  const allowed = new Set(data.settings.focusAllowedApps);
  const blocked = focus?.phase === 'focus' && focus.endsAt > now ? focus.blockedApps.filter((p) => !allowed.has(p)) : [];

  return {
    warnPercent: data.settings.limitWarningPercent,
    notifyWarnings: data.settings.notificationsEnabled && data.settings.limitWarnings,
    strings,
    rules: [...parentalRules(data, strings), ...rules],
    focus: blocked.length ? { endsAt: focus!.endsAt, packages: blocked } : null,
  };
}
