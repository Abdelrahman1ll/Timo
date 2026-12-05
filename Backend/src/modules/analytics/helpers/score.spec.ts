import { productivityScore, type DayMetrics } from './score';

const empty: DayMetrics = {
  tasksDone: 0, tasksTotal: 0, habitsDone: 0, habitsTotal: 0,
  focusMinutes: 0, focusGoalMinutes: 120, screenMinutes: null, screenGoalMinutes: 180,
};

describe('productivityScore', () => {
  it('is absent when there is nothing to measure', () => {
    expect(productivityScore(empty)).toBeNull();
  });

  it('gives full marks for a complete day', () => {
    expect(productivityScore({ ...empty, tasksDone: 3, tasksTotal: 3, focusMinutes: 150, screenMinutes: 100 })).toBe(100);
  });

  it('removes screen marks at twice the goal', () => {
    expect(productivityScore({ ...empty, focusMinutes: 120, screenMinutes: 360 })).toBe(63);
  });
});
