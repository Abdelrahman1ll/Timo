/** The slowest pace: one new phone every five minutes. */
export const MAX_INTERVAL_SECONDS = 300;
/** With many phones the pace quickens so that all of them are reached within about a day. */
export const ROLLOUT_SECONDS = 24 * 3600;

export function intervalSeconds(devices: number): number {
  return Math.min(MAX_INTERVAL_SECONDS, ROLLOUT_SECONDS / Math.max(devices, 1));
}

/**
 * How many phones may have the update by now: the first at once, then one more per interval.
 * Turns nobody took are kept, so a phone that comes online late does not wait.
 */
export function openSlots(publishedAt: Date, now: Date, devices: number, chosenInterval: number | null): number {
  if (chosenInterval === 0) return Number.MAX_SAFE_INTEGER;
  const interval = chosenInterval ?? intervalSeconds(devices);
  const elapsed = Math.max(0, now.getTime() - publishedAt.getTime()) / 1000;
  return 1 + Math.floor(elapsed / interval);
}
