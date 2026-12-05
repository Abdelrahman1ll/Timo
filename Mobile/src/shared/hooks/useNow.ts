import { useEffect, useState } from 'react';
import { toLocalDate } from '../domain/dates';

export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return { now, today: toLocalDate(now) };
}
