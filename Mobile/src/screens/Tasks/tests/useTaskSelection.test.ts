import { act } from '@testing-library/react-native';
import { renderLogic } from '../../../shared/testing/app';
import { taskDeletionOperations, useTaskSelection } from '../logic/useTaskSelection';

describe('useTaskSelection', () => {
  it('toggles individual and visible task selections without losing other selected ids', async () => {
    const { result } = await renderLogic(useTaskSelection);

    await act(async () => result.current.select('hidden-task'));
    await act(async () => result.current.toggleSelection('task-1'));
    await act(async () => result.current.toggleAll(['task-1', 'task-2']));
    expect([...result.current.selectedIds].sort()).toEqual(['hidden-task', 'task-1', 'task-2']);

    await act(async () => result.current.toggleAll(['task-1', 'task-2']));
    expect([...result.current.selectedIds]).toEqual(['hidden-task']);
    await act(async () => result.current.clearSelection());
    expect(result.current.selectedIds.size).toBe(0);
  });

  it('creates one explicit delete operation per selected task', () => {
    expect(taskDeletionOperations(['a', 'b'])).toEqual([
      { key: 'task-select-delete:a', op: { type: 'task.delete', id: 'a' } },
      { key: 'task-select-delete:b', op: { type: 'task.delete', id: 'b' } },
    ]);
  });
});
