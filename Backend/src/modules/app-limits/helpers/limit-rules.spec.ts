import { allowanceFor } from './limit-rules';

describe('allowanceFor', () => {
  it('prefers the weekday override', () => {
    // 2026-12-05 is a Saturday, ISO weekday 6.
    expect(allowanceFor({ dailyMinutes: 30, dayOverrides: { '6': 90 } }, '2026-12-05')).toBe(90);
    expect(allowanceFor({ dailyMinutes: 30, dayOverrides: { '6': 90 } }, '2026-12-04')).toBe(30);
  });

  it('has no budget for a schedule-only rule', () => {
    expect(allowanceFor({ dailyMinutes: null, dayOverrides: null }, '2026-12-05')).toBeNull();
  });
});
