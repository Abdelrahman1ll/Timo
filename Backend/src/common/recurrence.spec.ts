import { occurrencesBetween, type Recurring } from './recurrence';

const item = (patch: Partial<Recurring>): Recurring => ({
  date: '2026-01-31',
  recurrence: 'NONE',
  recurrenceDays: [],
  recurrenceEnd: null,
  ...patch,
});

describe('recurrence', () => {
  it('occurs once without recurrence', () => {
    expect(occurrencesBetween(item({}), '2026-01-01', '2026-03-01')).toEqual(['2026-01-31']);
  });

  it('clamps monthly repeats to short months', () => {
    expect(occurrencesBetween(item({ recurrence: 'MONTHLY' }), '2026-02-01', '2026-04-30')).toEqual([
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });

  it('honours custom days and the end date', () => {
    const rule = item({ date: '2026-06-01', recurrence: 'CUSTOM', recurrenceDays: [1, 3], recurrenceEnd: '2026-06-08' });
    expect(occurrencesBetween(rule, '2026-05-25', '2026-06-30')).toEqual(['2026-06-01', '2026-06-03', '2026-06-08']);
  });
});
