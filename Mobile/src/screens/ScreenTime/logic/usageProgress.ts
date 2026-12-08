export interface UsageProgress {
  percent: number;
  usedMinutes: number;
  remainingMinutes: number;
  reached: boolean;
}

export function usageProgress(usedMs: number, allowedMinutes: number): UsageProgress {
  const allowedMs = Math.max(0, allowedMinutes) * 60_000;
  const used = Math.max(0, Number.isFinite(usedMs) ? usedMs : 0);
  const reached = allowedMs === 0 || used >= allowedMs;
  return {
    percent: reached ? 100 : Math.round((used / allowedMs) * 100),
    usedMinutes: Math.floor(used / 60_000),
    remainingMinutes: Math.ceil(Math.max(0, allowedMs - used) / 60_000),
    reached,
  };
}
