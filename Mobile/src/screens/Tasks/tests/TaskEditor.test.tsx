import { fireEvent, screen } from '@testing-library/react-native';
import { makeTask, renderWithApp } from '../../../shared/testing/app';
import { emptyTask } from '../logic/taskForm';
import { TaskEditor } from '../TaskEditor';

describe('TaskEditor', () => {
  const props = { isNew: true, categories: [], onDelete: jest.fn(), onPostpone: jest.fn(), onCreateCategory: jest.fn() };

  it('refuses an untitled task, then saves a titled one', async () => {
    const onSave = jest.fn();
    await renderWithApp(<TaskEditor {...props} initial={emptyTask('t', null)} onSave={onSave} />);
    await fireEvent.press(screen.getByTestId('task-save'));
    expect(screen.getByTestId('task-error')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('task-title'), 'Call mum');
    await fireEvent.press(screen.getByTestId('priority-URGENT'));
    await fireEvent.press(screen.getByTestId('task-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Call mum', priority: 'URGENT' }));
  });

  it('spins only the button that was pressed', async () => {
    const editor = (busy: boolean) => (
      <TaskEditor {...props} isNew={false} busy={busy} initial={{ ...emptyTask('t', null), title: 'Call mum' }} onSave={jest.fn()} />
    );
    const view = await renderWithApp(editor(false));
    await fireEvent.press(screen.getByTestId('task-save'));
    await view.rerender(editor(true));
    expect(screen.getByTestId('task-save').props.accessibilityState.busy).toBe(true);
    expect(screen.getByTestId('task-postpone').props.accessibilityState.busy).toBe(false);
    expect(screen.getByTestId('task-delete').props.accessibilityState.busy).toBe(false);
  });

  it('shows independent start and due date/time pickers', async () => {
    await renderWithApp(<TaskEditor {...props} initial={emptyTask('t', '2026-12-08')} onSave={jest.fn()} />);
    expect(screen.getByTestId('task-start-date')).toBeTruthy();
    expect(screen.getByTestId('task-start')).toBeTruthy();
    expect(screen.getByTestId('task-due-date')).toBeTruthy();
    expect(screen.getByTestId('task-due-time')).toBeTruthy();
  });

  it('hides the time of a task that waits for another and saves it without one', async () => {
    const onSave = jest.fn();
    const parent = makeTask({ id: 'p', title: 'Earn money', date: '2026-12-10' });
    await renderWithApp(<TaskEditor {...props} initial={{ ...emptyTask('t', '2026-12-08'), title: 'Buy a bike' }} waitable={[parent]} onSave={onSave} />);
    expect(screen.getByTestId('task-start')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('after-Earn money'));
    expect(screen.queryByTestId('task-start')).toBeNull();
    expect(screen.queryByTestId('repeat-DAILY')).toBeNull();
    expect(screen.getByTestId('task-waiting-hint')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('task-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ afterTaskId: 'p', date: null, startTime: null }));
    await fireEvent.press(screen.getByTestId('after-none'));
    expect(screen.getByTestId('task-start')).toBeTruthy();
  });
});
