import { dateRange, weekdayOf } from './time';

export interface Recurring {
  date: string | null;
  dueDate?: string | null;
  recurrence: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM';
  recurrenceDays: number[];
  recurrenceEnd: string | null;
}

function lastDayOfMonth(date: string): number {
  const [year, month] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function occursOn(item: Recurring, day: string): boolean {
  if (item.recurrence === 'NONE') return (item.date ?? item.dueDate ?? null) === day;
  if (!item.date) return false;
  if (day < item.date) return false;
  if (item.recurrenceEnd && day > item.recurrenceEnd) return false;
  switch (item.recurrence) {
    case 'DAILY':
      return true;
    case 'WEEKLY':
      return weekdayOf(day) === weekdayOf(item.date);
    case 'CUSTOM':
      return item.recurrenceDays.includes(weekdayOf(day));
    case 'MONTHLY': {
      // A task created on the 31st runs on the last day of shorter months.
      const anchor = Number(item.date.slice(8));
      return Number(day.slice(8)) === Math.min(anchor, lastDayOfMonth(day));
    }
  }
}

export function occurrencesBetween(item: Recurring, from: string, to: string): string[] {
  return dateRange(from, to).filter((day) => occursOn(item, day));
}
