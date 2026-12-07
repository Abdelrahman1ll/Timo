import { useState } from 'react';
import { api } from '../../../shared/api/api';
import type { DayMetrics } from '../../../shared/api/types';
import { addDays, dateRange } from '../../../shared/domain/dates';
import { habitProgress } from '../../../shared/domain/progress';
import { useNow } from '../../../shared/hooks/useNow';
import { useView } from '../../../shared/store/hooks';

export type Range = 'week' | 'month' | 'year' | 'custom';
export type CompareMode = 'previous' | 'lastYear';

export const series = (days: DayMetrics[], key: 'score' | 'tasksDone' | 'focusMinutes' | 'screenMinutes') =>
  days.map((d) => ({ date: d.date, value: d[key] ?? 0 }));

function resolveRange(range: Range, today: string, customFrom: string, customTo: string) {
  if (range === 'week') return { from: addDays(today, -6), to: today };
  if (range === 'month') return { from: addDays(today, -29), to: today };
  if (range === 'year') return { from: addDays(today, -364), to: today };
  const ordered = customFrom <= customTo ? { from: customFrom, to: customTo } : { from: customTo, to: customFrom };
  const span = dateRange(ordered.from, ordered.to).length;
  return span > 365 ? { from: addDays(ordered.to, -364), to: ordered.to } : ordered;
}

export function useStatistics() {
  const view = useView();
  const { today } = useNow();
  const [range, setRange] = useState<Range>('week');
  const [compareMode, setCompareMode] = useState<CompareMode>('previous');
  const [customFrom, setCustomFrom] = useState(() => addDays(today, -365));
  const [customTo, setCustomTo] = useState(() => addDays(today, -359));

  const { from, to } = resolveRange(range, today, customFrom, customTo);
  const spanDays = Math.max(1, dateRange(from, to).length);
  const shift = compareMode === 'lastYear' ? -365 : -spanDays;
  const compareFrom = addDays(from, shift);
  const compareTo = addDays(to, shift);

  const report = api.useReportQuery({ from, to });
  const compare = api.useReportQuery({ from: compareFrom, to: compareTo });

  return {
    range,
    setRange,
    compareMode,
    setCompareMode,
    from,
    to,
    customFrom,
    setCustomFrom,
    customTo,
    setCustomTo,
    report: report.data,
    compareReport: compare.data,
    failed: report.isError,
    loading: report.isLoading,
    habits: view.habits.map((h) => ({ id: h.id, title: h.title, ...habitProgress(h, today, view.settings.weekStartsOn) })),
  };
}
