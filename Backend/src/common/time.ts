/**
 * Calendar helpers. A "local date" is "YYYY-MM-DD" and a "local time" is "HH:mm",
 * both interpreted in the user's IANA timezone.
 */
export const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const DAY_MS = 86_400_000;

function toUtcNoon(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}

export function isRealDate(date: string): boolean {
  if (!DATE_PATTERN.test(date)) return false;
  return toUtcNoon(date).toISOString().slice(0, 10) === date;
}

export function addDays(date: string, days: number): string {
  return new Date(toUtcNoon(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  return Math.round((toUtcNoon(to).getTime() - toUtcNoon(from).getTime()) / DAY_MS);
}

/** Compares local wall-clock date-times without converting them to UTC instants. */
export function compareLocalDateTimes(dateA: string, timeA: string, dateB: string, timeB: string): number {
  const dateOrder = dateA.localeCompare(dateB);
  if (dateOrder) return dateOrder;
  const minuteOfDay = (time: string) => {
    const [hour, minute] = time.split(':').map(Number);
    return hour * 60 + minute;
  };
  return minuteOfDay(timeA) - minuteOfDay(timeB);
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export function weekdayOf(date: string): number {
  return toUtcNoon(date).getUTCDay() || 7;
}

export function startOfWeek(date: string, weekStartsOn = 1): string {
  return addDays(date, -((weekdayOf(date) - weekStartsOn + 7) % 7));
}

export function dateRange(from: string, to: string): string[] {
  const length = diffDays(from, to) + 1;
  return length > 0 ? Array.from({ length }, (_, i) => addDays(from, i)) : [];
}

export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

function wallClock(instant: number, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
}

/**
 * The instant at which clocks in `timezone` show `date time`.
 * A time skipped by a DST jump resolves to the same distance after the jump.
 */
export function zonedToUtc(date: string, time: string, timezone: string): Date {
  const target = Date.parse(`${date}T${time}:00Z`);
  const offsetAt = (instant: number) => wallClock(instant, timezone) - instant;
  const first = target - offsetAt(target);
  const second = target - offsetAt(first);
  return new Date(wallClock(second, timezone) === target ? second : Math.max(first, second));
}

export function todayIn(timezone: string, now = new Date()): string {
  return new Date(wallClock(now.getTime(), timezone)).toISOString().slice(0, 10);
}
