import { makeLimit } from '../../../shared/testing/app';
import { hasRule, toForm, toRules } from '../logic/limitForm';

describe('limitForm', () => {
  it('round trips a stored limit', () => {
    const limit = makeLimit({ dayOverrides: { '5': 90 }, blockWindows: [{ days: [1], start: '22:00', end: '06:00' }] });
    expect(toRules(toForm(limit))).toMatchObject({ dailyMinutes: 60, blockWindows: limit.blockWindows });
    expect(toRules(toForm(limit)).dayOverrides?.['5']).toBe(90);
  });

  it('needs a budget or a schedule', () => {
    expect(hasRule({ ...toForm(), limited: false })).toBe(false);
    expect(hasRule({ ...toForm(), limited: false, scheduled: true })).toBe(true);
    expect(hasRule({ ...toForm(), limited: false, scheduled: true, days: [] })).toBe(false);
  });
});
