import { makeLimit } from '../../../shared/testing/app';
import { exceptionsLeft, newException } from '../logic/exceptions';

const now = new Date('2026-12-05T10:00:00Z');

describe('exceptions', () => {
  it('counts what is left for the day', () => {
    const used = newException(makeLimit(), '2026-12-05', 'c', now);
    expect(exceptionsLeft(makeLimit({ exceptions: [used] }), '2026-12-05')).toBe(1);
    expect(exceptionsLeft(makeLimit({ exceptions: [used] }), '2026-12-06')).toBe(2);
    expect(exceptionsLeft(makeLimit({ allowExceptions: false }), '2026-12-05')).toBe(0);
  });

  it('lasts as long as the limit says', () => {
    expect(newException(makeLimit(), '2026-12-05', 'c', now).expiresAt).toBe('2026-12-05T10:05:00.000Z');
  });
});
