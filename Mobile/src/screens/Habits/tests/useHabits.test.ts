import { act } from '@testing-library/react-native';
import { makeHabit, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { emptyHabit, useHabits, validateHabit } from '../logic/useHabits';

describe('useHabits', () => {
  it('validates a habit', () => {
    expect(validateHabit(emptyHabit('h', '2026-12-05'))).toBe('title');
    expect(validateHabit({ ...emptyHabit('h', '2026-12-05'), title: 'A', days: [] })).toBe('days');
  });

  it('logs and undoes without going below zero', async () => {
    const store = signedInStore({ habits: [makeHabit()] });
    const { result } = await renderLogic(useHabits, store);
    await act(async () => result.current.log(result.current.habits[0].habit, 1));
    expect(result.current.habits[0].progress.done).toBe(true);
    await act(async () => result.current.log(result.current.habits[0].habit, -1));
    await act(async () => result.current.log(result.current.habits[0].habit, -1));
    expect(result.current.habits[0].today).toBe(0);
    expect(queued(store).at(-1)).toMatchObject({ type: 'habit.record', count: 0 });
  });
});
