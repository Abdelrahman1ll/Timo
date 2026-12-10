import { dayScore } from '../logic/score';

const empty = { tasksDone: 0, tasksTotal: 0, habitsDone: 0, habitsTotal: 0, focusMinutes: 0, focusGoalMinutes: 120, screenMinutes: null, screenGoalMinutes: 180 };

describe('dayScore', () => {
  it('has no score when there is nothing to measure', () => {
    expect(dayScore(empty)).toBeNull();
  });

  it('weighs only what the day has', () => {
    expect(dayScore({ ...empty, tasksDone: 1, tasksTotal: 1, focusMinutes: 120 })).toBe(100);
    expect(dayScore({ ...empty, tasksTotal: 2 })).toBe(0);
  });
});
