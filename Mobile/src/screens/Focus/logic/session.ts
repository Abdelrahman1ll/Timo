import { toLocalDate } from '../../../shared/domain/dates';
import type { Op } from '../../../shared/offline/ops';
import type { ActiveFocus } from '../../../shared/store/data';

export const PRESETS = [25, 50, 90] as const;

/** About a minute of rest for every five of work, in steps of five. */
export const suggestedBreak = (minutes: number) => Math.min(30, Math.max(5, Math.round(minutes / 25) * 5));

/** The breaks offered for a session of this length, the suggested one among them. */
export const breakOptions = (minutes: number) => [...new Set([0, 5, 10, 15, suggestedBreak(minutes)])].sort((a, b) => a - b);

export function startFocus(clientId: string, plannedMinutes: number, breakMinutes: number, blockedApps: string[], completedInCycle: number, now = Date.now()): ActiveFocus {
  return { clientId, phase: 'focus', startedAt: now, endsAt: now + plannedMinutes * 60_000, plannedMinutes, breakMinutes, completedInCycle, blockedApps };
}

/** The record of a focus phase that ran from its start until `endedAt`. */
export function sessionRecord(focus: ActiveFocus, endedAt: number): Op {
  const end = Math.min(endedAt, focus.endsAt);
  return {
    type: 'focus.save',
    clientId: focus.clientId,
    session: {
      plannedMinutes: focus.plannedMinutes,
      breakMinutes: focus.breakMinutes,
      actualSeconds: Math.max(0, Math.round((end - focus.startedAt) / 1000)),
      status: end >= focus.endsAt ? 'COMPLETED' : 'CANCELLED',
      startedAt: new Date(focus.startedAt).toISOString(),
      endedAt: new Date(end).toISOString(),
      localDate: toLocalDate(new Date(focus.startedAt)),
      blockedApps: focus.blockedApps,
    },
  };
}

/**
 * Moves an expired phase forward. Works however late it is called, so a session
 * that finished while the app was closed is still recorded with its real end.
 */
export function advance(focus: ActiveFocus, now: number): { focus: ActiveFocus | null; record: Op | null } {
  if (now < focus.endsAt) return { focus, record: null };
  if (focus.phase === 'break') return { focus: null, record: null };
  const record = sessionRecord(focus, focus.endsAt);
  const breakEnds = focus.endsAt + focus.breakMinutes * 60_000;
  if (breakEnds <= now) return { focus: null, record };
  return {
    record,
    focus: { ...focus, phase: 'break', startedAt: focus.endsAt, endsAt: breakEnds, completedInCycle: focus.completedInCycle + 1 },
  };
}

export const countdown = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};
