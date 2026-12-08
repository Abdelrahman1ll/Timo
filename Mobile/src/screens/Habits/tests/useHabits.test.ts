import { act } from '@testing-library/react-native';
import { makeHabit, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { emptyHabit, useHabits, validateHabit } from '../logic/useHabits';

describe('useHabits', () => {
  afterEach(() => {
    jest.mocked(global.fetch).mockReset().mockImplementation(async () => {
      throw new TypeError('Network request failed');
    });
  });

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

  it('keeps a habit draft open after rejection and closes after retry', async () => {
    jest.mocked(global.fetch)
      .mockReset()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Invalid reminder' }), { status: 400 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const store = signedInStore();
    const { result } = await renderLogic(useHabits, store);
    await act(async () => result.current.create());
    const habit = { ...result.current.editing!.habit, title: 'Read daily' };

    await act(async () => expect(await result.current.save(habit)).toBe(false));
    expect(result.current.editing).not.toBeNull();
    expect(result.current.failure).toBe('Invalid reminder');

    await act(async () => expect(await result.current.save(habit)).toBe(true));
    expect(result.current.editing).toBeNull();
    expect(store.getState().data.snapshot.habits[0]).toMatchObject({ title: 'Read daily' });
  });
});
