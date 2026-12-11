import { intervalSeconds, openSlots } from './rollout';

const at = (minutes: number) => new Date(Date.UTC(2027, 0, 1, 0, minutes));

describe('rollout', () => {
  it('sends one phone every five minutes while there are few', () => {
    expect(intervalSeconds(0)).toBe(300);
    expect(intervalSeconds(288)).toBe(300);
  });

  it('quickens so that many phones are reached within a day', () => {
    expect(intervalSeconds(720)).toBe(120);
    expect(intervalSeconds(8640)).toBe(10);
  });

  it('opens one turn at publishing and one more per interval', () => {
    expect(openSlots(at(0), at(0), 3, null)).toBe(1);
    expect(openSlots(at(0), at(4), 3, null)).toBe(1);
    expect(openSlots(at(0), at(11), 3, null)).toBe(3);
  });

  it('follows a chosen interval, and 0 means everyone', () => {
    expect(openSlots(at(0), at(11), 3, 120)).toBe(6);
    expect(openSlots(at(0), at(0), 3, 0)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('never closes the first turn when clocks disagree', () => {
    expect(openSlots(at(5), at(0), 3, null)).toBe(1);
  });
});
