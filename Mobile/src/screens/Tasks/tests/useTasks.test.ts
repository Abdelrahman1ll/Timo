import { act, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { router, useLocalSearchParams } from 'expo-router';
import { addDays, toLocalDate } from '../../../shared/domain/dates';
import { makeTask, queued, renderLogic, signedInStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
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

  it('notifies after a save', async () => {
    jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
    const { result } = await renderLogic(useTasks, signedInStore());
    await act(async () => result.current.create());
    await act(async () => result.current.save({ ...emptyTask('new', today), title: 'Plan' }));
    await waitFor(() =>
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
        expect.objectContaining({ content: expect.objectContaining({ title: 'Task added', body: 'Plan' }) }),
      ),
    );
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

  it('keeps task completion independent from selection and deletion', async () => {
    const store = signedInStore({ tasks: [makeTask({ date: today })] });
    const { result } = await renderLogic(useTasks, store);

    await act(async () => result.current.toggle(result.current.list[0]));
    expect(result.current.selectedIds.size).toBe(0);
    expect(store.getState().data.snapshot.tasks).toHaveLength(1);
    expect(store.getState().data.snapshot.tasks[0].completedAt).toBeTruthy();
    expect(queued(store).some((op) => op.type === 'task.delete')).toBe(false);
  });

  it('does not offer task selection to a child account', async () => {
    const store = signedInStore({ tasks: [makeTask()] });
    store.dispatch(sessionActions.signedIn({ user: { ...USER, role: 'CHILD' }, deviceId: 'device-1' }));
    const { result } = await renderLogic(useTasks, store);

    expect(result.current.canSelectTasks).toBe(false);
  });

  it('opens the editor asked for by another screen', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ edit: 'task-1' });
    const { result } = await renderLogic(useTasks, signedInStore({ tasks: [makeTask()] }));
    expect(result.current.editing?.task.id).toBe('task-1');
    expect(router.setParams).toHaveBeenCalled();
  });
});
