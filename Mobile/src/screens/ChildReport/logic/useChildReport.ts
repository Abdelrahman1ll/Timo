import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { api } from '../../../shared/api/api';
import { useNow } from '../../../shared/hooks/useNow';
import { rangeOf, type Period } from './period';

export type Order = 'time' | 'opens';

export function useChildReport() {
  const { id: childId = '' } = useLocalSearchParams<{ id?: string }>();
  const { today } = useNow();
  const [period, setPeriod] = useState<Period>('week');
  const [back, setBack] = useState(0);
  const [order, setOrder] = useState<Order>('time');
  const [selected, setSelected] = useState<string | null>(null);
  const range = rangeOf(period, today, back);
  const query = api.useChildReportQuery({ childId, ...range }, { skip: !childId, pollingInterval: 60_000 });
  // Only the answer for the period on screen; the previous one would be mislabelled.
  const data = query.currentData;
  const apps = [...(data?.apps ?? [])].sort((a, b) => (order === 'opens' ? b.launches - a.launches : b.durationSec - a.durationSec));
  return {
    period,
    setPeriod: (next: Period) => {
      setPeriod(next);
      setBack(0);
    },
    range,
    data,
    apps,
    order,
    setOrder,
    selected,
    toggle: (appIdentifier: string) => setSelected((current) => (current === appIdentifier ? null : appIdentifier)),
    offline: query.isError,
    loading: query.isFetching && !data,
    canGoBack: !data || range.from > data.connectedSince,
    canGoForward: back > 0,
    previous: () => setBack((n) => n + 1),
    next: () => setBack((n) => Math.max(0, n - 1)),
  };
}
