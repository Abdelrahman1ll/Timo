import type { Limit, SnapshotData } from '../api/types';
import { weekdayOf } from './dates';

export const allowanceFor = (limit: Pick<Limit, 'dailyMinutes' | 'dayOverrides'>, date: string): number | null =>
  limit.dayOverrides?.[String(weekdayOf(date))] ?? limit.dailyMinutes;

export function limitTarget(data: SnapshotData, limit: Limit) {
  if (limit.scope === 'APP') {
    const app = data.applications.find((a) => a.id === limit.applicationId);
    return { name: app?.displayName ?? '', identifiers: app ? [app.appIdentifier] : [] };
  }
  const group = data.groups.find((g) => g.id === limit.groupId);
  return {
    name: group?.name ?? '',
    identifiers: data.applications.filter((a) => a.groupId === limit.groupId).map((a) => a.appIdentifier),
  };
}

export interface LimitStatus {
  id: string;
  name: string;
  allowance: number;
  used: number;
  remaining: number;
}

export function limitStatuses(data: SnapshotData, usageMs: Record<string, number>, date: string): LimitStatus[] {
  return data.limits.flatMap((limit) => {
    const allowance = limit.isEnabled ? allowanceFor(limit, date) : null;
    if (allowance === null) return [];
    const { name, identifiers } = limitTarget(data, limit);
    const used = Math.floor(identifiers.reduce((sum, id) => sum + (usageMs[id] ?? 0), 0) / 60_000);
    return [{ id: limit.id, name, allowance, used, remaining: Math.max(0, allowance - used) }];
  });
}
