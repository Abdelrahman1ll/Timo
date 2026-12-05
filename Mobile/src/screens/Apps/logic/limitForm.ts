import type { Limit } from '../../../shared/api/types';

export interface LimitForm {
  limited: boolean;
  minutes: number;
  perDay: boolean;
  dayMinutes: Record<string, number>;
  scheduled: boolean;
  start: string;
  end: string;
  days: number[];
  allowExceptions: boolean;
  exceptionMinutes: number;
  maxExceptionsPerDay: number;
}

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

export function toForm(limit?: Limit): LimitForm {
  const window = limit?.blockWindows?.[0];
  const minutes = limit?.dailyMinutes ?? 60;
  return {
    limited: limit ? limit.dailyMinutes !== null || !!limit.dayOverrides : true,
    minutes,
    perDay: !!limit?.dayOverrides && Object.keys(limit.dayOverrides).length > 0,
    dayMinutes: Object.fromEntries(ALL_DAYS.map((d) => [String(d), limit?.dayOverrides?.[String(d)] ?? minutes])),
    scheduled: !!window,
    start: window?.start ?? '22:00',
    end: window?.end ?? '07:00',
    days: window?.days ?? ALL_DAYS,
    allowExceptions: limit?.allowExceptions ?? true,
    exceptionMinutes: limit?.exceptionMinutes ?? 5,
    maxExceptionsPerDay: limit?.maxExceptionsPerDay ?? 3,
  };
}

export const hasRule = (form: LimitForm) => form.limited || (form.scheduled && form.days.length > 0);

export function toRules(form: LimitForm) {
  return {
    dailyMinutes: form.limited ? form.minutes : null,
    dayOverrides: form.limited && form.perDay ? form.dayMinutes : null,
    blockWindows: form.scheduled && form.days.length ? [{ days: form.days, start: form.start, end: form.end }] : null,
    allowExceptions: form.allowExceptions,
    exceptionMinutes: form.exceptionMinutes,
    maxExceptionsPerDay: form.maxExceptionsPerDay,
    isEnabled: true,
  };
}
