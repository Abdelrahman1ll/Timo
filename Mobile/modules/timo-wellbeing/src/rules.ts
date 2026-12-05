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
      const minutes: Record<string, number> = {};
      for (let day = 1; day <= 7; day++) {
        const value = limit.dayOverrides?.[String(day)] ?? limit.dailyMinutes;
        if (value !== null && value !== undefined) minutes[String(day)] = value;
      }
      return {
        limitId: limit.id,
        name: target.name,
        packages: target.identifiers,
        minutes,
        windows: (limit.blockWindows ?? []).map((w) => ({ days: w.days, start: toMinutes(w.start), end: toMinutes(w.end) })),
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
    rules,
    focus: blocked.length ? { endsAt: focus!.endsAt, packages: blocked } : null,
  };
}
