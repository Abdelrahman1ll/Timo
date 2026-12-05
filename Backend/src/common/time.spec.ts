import { addDays, isRealDate, startOfWeek, todayIn, weekdayOf, zonedToUtc } from './time';

describe('time', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('rejects dates that do not exist', () => {
    expect(isRealDate('2026-02-30')).toBe(false);
    expect(isRealDate('2026-02-28')).toBe(true);
  });

  it('uses ISO weekdays and configurable week starts', () => {
    expect(weekdayOf('2026-12-06')).toBe(7);
    expect(startOfWeek('2026-12-06', 1)).toBe('2026-11-30');
    expect(startOfWeek('2026-12-06', 6)).toBe('2026-12-05');
  });

  it('keeps wall-clock time across DST', () => {
    expect(zonedToUtc('2026-01-15', '07:00', 'Europe/London').toISOString()).toBe('2026-01-15T07:00:00.000Z');
    expect(zonedToUtc('2026-07-15', '07:00', 'Europe/London').toISOString()).toBe('2026-07-15T06:00:00.000Z');
  });

  it('moves a skipped wall-clock time forward', () => {
    expect(zonedToUtc('2026-03-29', '01:30', 'Europe/London').toISOString()).toBe('2026-03-29T01:30:00.000Z');
  });

  it('reports the local date of an instant', () => {
    expect(todayIn('Asia/Tokyo', new Date('2026-12-05T20:00:00Z'))).toBe('2026-12-06');
  });
});
