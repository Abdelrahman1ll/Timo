import { habitProgress, type HabitRule } from './streaks';

const daily: HabitRule = { frequency: 'DAILY', days: [1, 2, 3, 4, 5, 6, 7], targetCount: 1, startDate: '2026-06-01' };
const on = (...dates: string[]) => dates.map((localDate) => ({ localDate, count: 1 }));

describe('habitProgress', () => {
  it('does not break a streak before today ends', () => {
    expect(habitProgress(daily, on('2026-06-01', '2026-06-02'), '2026-06-03').currentStreak).toBe(2);
  });

  it('breaks on a missed scheduled day and remembers the best run', () => {
    const result = habitProgress(daily, on('2026-06-01', '2026-06-02', '2026-06-04'), '2026-06-04');
    expect(result.currentStreak).toBe(1);
    expect(result.bestStreak).toBe(2);
  });

  it('ignores unscheduled days', () => {
    const weekdays = { ...daily, days: [1, 2, 3, 4, 5] };
    expect(habitProgress(weekdays, on('2026-06-05', '2026-06-08'), '2026-06-08').currentStreak).toBe(2);
  });

  it('counts weekly habits per week', () => {
    const weekly: HabitRule = { ...daily, frequency: 'WEEKLY', targetCount: 2 };
    const result = habitProgress(weekly, on('2026-06-02', '2026-06-04', '2026-06-09'), '2026-06-10');
    expect(result).toMatchObject({ currentStreak: 1, count: 1, done: false });
  });
});
