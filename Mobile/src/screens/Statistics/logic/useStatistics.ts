import { useState } from 'react';
import { api } from '../../../shared/api/api';
import type { DayMetrics } from '../../../shared/api/types';
import { addDays } from '../../../shared/domain/dates';
import { habitProgress } from '../../../shared/domain/progress';
import { useNow } from '../../../shared/hooks/useNow';
import { useView } from '../../../shared/store/hooks';

export type Range = 'week' | 'month';

export const series = (days: DayMetrics[], key: 'score' | 'tasksDone' | 'focusMinutes' | 'screenMinutes') =>
  days.map((d) => ({ date: d.date, value: d[key] ?? 0 }));

export function useStatistics() {
  const view = useView();
  const { today } = useNow();
  const [range, setRange] = useState<Range>('week');
  const report = api.useReportQuery({ from: addDays(today, range === 'week' ? -6 : -29), to: today });
  return {
    range,
    setRange,
    report: report.data,
    failed: report.isError,
    loading: report.isLoading,
    habits: view.habits.map((h) => ({ id: h.id, title: h.title, ...habitProgress(h, today, view.settings.weekStartsOn) })),
  };
}
