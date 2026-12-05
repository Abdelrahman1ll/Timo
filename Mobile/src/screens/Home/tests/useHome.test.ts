import { act } from '@testing-library/react-native';
import { toLocalDate } from '../../../shared/domain/dates';
import { makeHabit, makeRoutine, makeTask, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { useHome } from '../logic/useHome';

const today = toLocalDate(new Date());

describe('useHome', () => {
  it('summarises today', async () => {
    const store = signedInStore({
      tasks: [makeTask({ date: today, startTime: '09:00' })],
      habits: [makeHabit()],
      routines: [makeRoutine()],
    });
    const { result } = await renderLogic(useHome, store);
    expect(result.current.name).toBe('Sara');
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.habitsTotal).toBe(1);
    expect(result.current.blocks.map((b) => b.key).sort()).toEqual(['item-1', 'task-1']);
    // Nothing measured and nothing from the server: no made-up number.
    expect(result.current.screenMinutes).toBeNull();
  });

  it('completes a task offline', async () => {
    const store = signedInStore({ tasks: [makeTask({ date: today })] });
    const { result } = await renderLogic(useHome, store);
    await act(async () => result.current.toggle('task-1', true));
    expect(queued(store)).toContainEqual({ type: 'task.complete', id: 'task-1', date: today, completed: true });
    expect(result.current.tasks[0].completed).toBe(true);
  });
});
