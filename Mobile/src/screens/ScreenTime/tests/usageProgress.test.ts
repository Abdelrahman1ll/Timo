import { usageProgress } from '../logic/usageProgress';

describe('usageProgress', () => {
  it('calculates 50% and 92% progress from the raw usage duration', () => {
    expect(usageProgress(30 * 60_000, 60)).toEqual({
      percent: 50,
      usedMinutes: 30,
      remainingMinutes: 30,
      reached: false,
    });
    expect(usageProgress(55 * 60_000, 60)).toEqual({
      percent: 92,
      usedMinutes: 55,
      remainingMinutes: 5,
      reached: false,
    });
  });

  it('caps progress at 100% and treats a zero-minute allowance as reached', () => {
    expect(usageProgress(90 * 60_000, 60)).toMatchObject({ percent: 100, remainingMinutes: 0, reached: true });
    expect(usageProgress(0, 0)).toMatchObject({ percent: 100, remainingMinutes: 0, reached: true });
  });
});
