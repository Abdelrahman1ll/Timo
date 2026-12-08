import { act } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { addDays, toLocalDate } from '../../../shared/domain/dates';
import { makeTask, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { emptyTask } from '../logic/taskForm';
import { useTasks } from '../logic/useTasks';

const today = toLocalDate(new Date());

describe('useTasks', () => {
  beforeEach(() => {
    jest.mocked(global.fetch).mockReset().mockImplementation(async () => new Response(null, { status: 204 }));
  });

  afterEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({}));

  it('creates, postpones and deletes after server acceptance', async () => {
    const store = signedInStore({ tasks: [makeTask({ date: today })] });
    const { result } = await renderLogic(useTasks, store);
    await act(async () => result.current.create());
    await act(async () => result.current.save({ ...emptyTask('new', today), title: ' Plan ' }));
    expect(result.current.list.map((t) => t.title).sort()).toEqual(['Plan', 'Write report']);
    await act(async () => result.current.edit('task-1'));
    await act(async () => result.current.postpone('task-1'));
    expect(store.getState().data.snapshot.tasks.find((t) => t.id === 'task-1')?.date).toBe(addDays(today, 1));
    await act(async () => result.current.edit('new'));
    await act(async () => result.current.remove('new'));
    expect(result.current.list.map((t) => t.id)).not.toContain('new');
    expect(queued(store)).toEqual([]);
  });

  it('opens a parent\u2019s task to read, not to edit', async () => {
    const { result } = await renderLogic(useTasks, signedInStore({ tasks: [makeTask({ date: today, assignedMemberId: 'm1' })] }));
    await act(async () => result.current.edit('task-1'));
    expect(result.current.assigned).toMatchObject({ id: 'task-1', completed: false });
    expect(result.current.editing?.task).not.toHaveProperty('assignedMemberId');
  });

  it('filters by priority', async () => {
    const { result } = await renderLogic(useTasks, signedInStore({ tasks: [makeTask()] }));
    await act(async () => result.current.setPriority('URGENT'));
    expect(result.current.list).toHaveLength(0);
  });

  it('opens the editor asked for by another screen', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ edit: 'task-1' });
    const { result } = await renderLogic(useTasks, signedInStore({ tasks: [makeTask()] }));
    expect(result.current.editing?.task.id).toBe('task-1');
    expect(router.setParams).toHaveBeenCalled();
  });
});
