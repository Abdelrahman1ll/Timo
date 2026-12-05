import { appUsage, remaining, screenByDay, violations } from './usage-report';

const use = (localDate: string, appIdentifier: string, durationSec: number) =>
  ({ localDate, appIdentifier, appName: appIdentifier, durationSec, launchCount: 1 });
const records = [use('2026-12-01', 'video', 3700), use('2026-12-02', 'video', 3600), use('2026-12-02', 'game', 120)];
const rule = { appIdentifier: 'video', appName: 'video', blocked: false, dailyMinutes: 60, dayOverrides: null };
const days = ['2026-12-01', '2026-12-02'];

describe('usage report', () => {
  it('counts only days over the limit and after the rule was set', () => {
    expect(violations(records, [{ ...rule, since: '2026-11-30' }], days)).toEqual([
      expect.objectContaining({ date: '2026-12-01', usedMinutes: 61, allowanceMinutes: 60 }),
    ]);
    expect(violations(records, [{ ...rule, since: '2026-12-01' }], days)).toEqual([]);
  });

  it('judges a blocked app and the whole phone', () => {
    const rules = [
      { ...rule, appIdentifier: 'game', blocked: true, dailyMinutes: null, since: '2026-11-30' },
      { ...rule, appIdentifier: '*', dailyMinutes: 61, since: '2026-11-30' },
    ];
    expect(violations(records, rules, days).map((v) => [v.date, v.appIdentifier])).toEqual([['2026-12-02', '*'], ['2026-12-02', 'game']]);
  });

  it('says what is left, never below zero', () => {
    const open = { ...rule, appIdentifier: 'game', dailyMinutes: null };
    expect(remaining(records, [rule, open], '2026-12-01')).toEqual([expect.objectContaining({ usedMinutes: 61, remainingMinutes: 0 })]);
  });

  it('keeps a day without data apart from a day of no use', () => {
    expect(screenByDay(records, '2026-12-02', '2026-12-03')).toEqual([
      { date: '2026-12-02', screenSec: 3720 },
      { date: '2026-12-03', screenSec: null },
    ]);
  });

  it('keeps a history for each app', () => {
    expect(appUsage(records, days)[0]).toMatchObject({ appIdentifier: 'video', durationSec: 7300, launches: 2, daily: [3700, 3600] });
  });
});
