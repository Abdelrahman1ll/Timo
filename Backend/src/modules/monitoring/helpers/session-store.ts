import { Injectable } from '@nestjs/common';
import type { EndReason, LiveSession } from './live-session';

/** The child has this long to answer a request. */
export const ANSWER_MS = 120_000;
/** A side that has not asked about its session for this long is gone. */
export const SILENCE_MS = 30_000;
/** After this the child has to be asked again. */
export const LONGEST_MS = 30 * 60_000;
/** An ended session is kept this long, so the other side learns why. */
const LINGER_MS = 60_000;

/**
 * Sessions live in this process's memory and nowhere else: there is no history of what was watched.
 * Like the Socket.IO channel, this assumes a single server instance.
 */
@Injectable()
export class SessionStore {
  private readonly sessions = new Map<string, LiveSession>();

  add(session: LiveSession) {
    this.sessions.set(session.id, session);
  }

  get(id: string) {
    return this.sessions.get(id);
  }

  openFor(childId: string) {
    return [...this.sessions.values()].find((s) => s.childId === childId && s.status !== 'ENDED');
  }

  end(session: LiveSession, reason: EndReason, now = Date.now()) {
    if (session.status === 'ENDED') return false;
    Object.assign(session, { status: 'ENDED', reason, endedAt: now, signals: [] });
    return true;
  }

  /** Ends what has lapsed and forgets what ended a while ago. Returns the sessions it ended. */
  sweep(now = Date.now()) {
    const ended: LiveSession[] = [];
    for (const session of this.sessions.values()) {
      if (session.status === 'ENDED') {
        if (now - session.endedAt! > LINGER_MS) this.sessions.delete(session.id);
        continue;
      }
      const reason = this.lapsed(session, now);
      if (reason && this.end(session, reason, now)) ended.push(session);
    }
    return ended;
  }

  private lapsed({ status, createdAt, acceptedAt, seen }: LiveSession, now: number): EndReason | null {
    if (status === 'REQUESTED') {
      if (now - createdAt > ANSWER_MS) return 'expired';
      return now - seen.PARENT > SILENCE_MS ? 'lost' : null;
    }
    if (now - acceptedAt! > LONGEST_MS) return 'timeout';
    return now - Math.min(seen.PARENT, seen.CHILD) > SILENCE_MS ? 'lost' : null;
  }
}
