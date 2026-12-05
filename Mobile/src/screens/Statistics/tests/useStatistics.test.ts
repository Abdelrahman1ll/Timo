import { act, waitFor } from '@testing-library/react-native';
import { makeHabit, renderLogic, signedInStore } from '../../../shared/testing/app';
import { series, useStatistics } from '../logic/useStatistics';

describe('useStatistics', () => {
  it('turns missing values into zero for the chart', () => {
    const day = { date: '2026-12-05', tasksDone: 1, tasksTotal: 2, habitsDone: 0, habitsTotal: 0, focusMinutes: 5, screenMinutes: null, score: null };
    expect(series([day], 'screenMinutes')).toEqual([{ date: '2026-12-05', value: 0 }]);
  });

  it('keeps habit streaks while offline', async () => {
    const { result } = await renderLogic(useStatistics, signedInStore({ habits: [makeHabit()] }));
    await act(async () => result.current.setRange('month'));
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.habits).toHaveLength(1);
  });
});
