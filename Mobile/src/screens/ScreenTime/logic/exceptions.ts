import type { Limit } from '../../../shared/api/types';

export const exceptionsLeft = (limit: Limit, date: string) =>
  limit.allowExceptions ? Math.max(0, limit.maxExceptionsPerDay - limit.exceptions.filter((e) => e.localDate === date).length) : 0;

export function newException(limit: Limit, date: string, clientId: string, now = new Date()) {
  return {
    clientId,
    localDate: date,
    grantedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + limit.exceptionMinutes * 60_000).toISOString(),
  };
}
