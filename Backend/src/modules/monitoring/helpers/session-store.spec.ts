import type { LiveSession } from './live-session';
import { ANSWER_MS, LONGEST_MS, SessionStore, SILENCE_MS } from './session-store';

const session = (patch: Partial<LiveSession> = {}) =>
  ({ id: 's1', childId: 'c1', status: 'REQUESTED', createdAt: 0, acceptedAt: null, seen: { PARENT: 0, CHILD: 0 }, signals: [], ...patch }) as LiveSession;

describe('SessionStore', () => {
  let store: SessionStore;
  beforeEach(() => (store = new SessionStore()));

  it('expires an unanswered request although the parent still waits', () => {
    store.add(session({ seen: { PARENT: ANSWER_MS, CHILD: 0 } }));
    expect(store.sweep(ANSWER_MS)).toEqual([]);
    expect(store.sweep(ANSWER_MS + 1)).toMatchObject([{ reason: 'expired' }]);
    expect(store.openFor('c1')).toBeUndefined();
  });

  it('ends a request the parent walked away from', () => {
    store.add(session());
    expect(store.sweep(SILENCE_MS + 1)).toMatchObject([{ reason: 'lost' }]);
  });

  it('ends a viewing when either side falls silent', () => {
    store.add(session({ status: 'ACTIVE', acceptedAt: 0, seen: { PARENT: SILENCE_MS, CHILD: 0 } }));
    expect(store.sweep(SILENCE_MS + 1)).toMatchObject([{ reason: 'lost' }]);
  });

  it('limits how long one permission lasts', () => {
    const late = LONGEST_MS + 1;
    store.add(session({ status: 'ACTIVE', acceptedAt: 0, seen: { PARENT: late, CHILD: late } }));
    expect(store.sweep(late)).toMatchObject([{ reason: 'timeout' }]);
  });

  it('forgets an ended session and its signals', () => {
    const live = session({ signals: [{ seq: 1, from: 'CHILD', type: 'offer', sdp: 'x' }] });
    store.add(live);
    store.end(live, 'child', 0);
    expect(live.signals).toEqual([]);
    expect(store.end(live, 'parent', 1)).toBe(false);
    store.sweep(60_001);
    expect(store.get('s1')).toBeUndefined();
  });
});
