// Local dates are "YYYY-MM-DD", local times "HH:mm", weekdays ISO (1 = Monday).

const pad = (n: number) => String(n).padStart(2, '0');
const noon = (date: string) => new Date(`${date}T12:00:00Z`);

export const toLocalDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toLocalTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function addDays(date: string, days: number): string {
  return new Date(noon(date).getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  return Math.round((noon(to).getTime() - noon(from).getTime()) / 86_400_000);
}

export const weekdayOf = (date: string) => noon(date).getUTCDay() || 7;

export const startOfWeek = (date: string, weekStartsOn = 1) =>
  addDays(date, -((weekdayOf(date) - weekStartsOn + 7) % 7));

export function dateRange(from: string, to: string): string[] {
  const result: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) result.push(day);
  return result;
}

/** The instant at which this device's clock shows `date time`. */
export function localInstant(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min, 0, 0);
}

export const minutesOfDay = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Compares local wall-clock date-times without converting them to UTC instants. */
export function compareLocalDateTimes(dateA: string, timeA: string, dateB: string, timeB: string): number {
  const dateOrder = dateA.localeCompare(dateB);
  return dateOrder || minutesOfDay(timeA) - minutesOfDay(timeB);
}

export function addMonths(month: string, count: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + count, 1));
  return d.toISOString().slice(0, 7);
}

/** Whole weeks covering a "YYYY-MM" month. */
export function monthGrid(month: string, weekStartsOn: number): string[] {
  const start = startOfWeek(`${month}-01`, weekStartsOn);
  const lastDay = addDays(`${addMonths(month, 1)}-01`, -1);
  const end = addDays(startOfWeek(lastDay, weekStartsOn), 6);
  return dateRange(start, end);
}

export function formatDate(date: string, language: string, options: Intl.DateTimeFormatOptions): string {
  const locale = language === 'ar' ? 'ar-EG' : 'en-GB';
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(noon(date));
}

export function splitMinutes(total: number) {
  return { hours: Math.floor(total / 60), minutes: Math.round(total % 60) };
}
