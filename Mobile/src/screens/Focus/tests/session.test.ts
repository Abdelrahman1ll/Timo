import { advance, countdown, sessionRecord, startFocus } from '../logic/session';

const start = Date.parse('2026-12-05T09:00:00Z');
const focus = startFocus('f', 25, 5, [], 0, start);

describe('focus session', () => {
  it('formats the countdown', () => {
    expect(countdown(25 * 60_000)).toBe('25:00');
    expect(countdown(-1)).toBe('00:00');
  });

  it('records a stop before the end as cancelled', () => {
    expect(sessionRecord(focus, start + 60_000)).toMatchObject({ session: { status: 'CANCELLED', actualSeconds: 60 } });
  });

  it('moves into the break, then ends', () => {
    expect(advance(focus, start + 1000).record).toBeNull();
    const done = advance(focus, start + 26 * 60_000);
    expect(done.record).toMatchObject({ session: { status: 'COMPLETED', actualSeconds: 1500 } });
    expect(done.focus).toMatchObject({ phase: 'break', completedInCycle: 1 });
    expect(advance(done.focus!, start + 40 * 60_000)).toEqual({ focus: null, record: null });
  });

  it('records a session that finished while the app was closed', () => {
    const late = advance(focus, start + 5 * 60 * 60_000);
    expect(late.focus).toBeNull();
    expect(late.record).toMatchObject({ session: { status: 'COMPLETED' } });
  });
});
