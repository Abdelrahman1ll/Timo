import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { toLocalDate } from '../../../shared/domain/dates';
import { makeTask, renderWithApp, signedInStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
import { TasksScreen } from '../design/TasksScreen';

const reply = (status: number, body: object = {}) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('TasksScreen', () => {
  afterEach(() => {
    jest.mocked(global.fetch).mockReset().mockImplementation(async () => {
      throw new TypeError('Network request failed');
    });
  });

  it('opens the editor and switches to the agenda', async () => {
    await renderWithApp(<TasksScreen />, signedInStore({ tasks: [makeTask()] }));
    expect(screen.getByTestId('task-Write report')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tasks-add'));
    expect(screen.getByTestId('task-title')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sheet-close'));
    await fireEvent.press(screen.getByTestId('tasks-mode-agenda'));
    expect(screen.getByTestId('agenda-next')).toBeTruthy();
  });

  it('selects tasks by long-press, supports select-all, and cancels selection', async () => {
    const tasks = [makeTask(), makeTask({ id: 'task-2', title: 'Read book' })];
    await renderWithApp(<TasksScreen />, signedInStore({ tasks }));

    await fireEvent(screen.getByTestId('task-Write report'), 'longPress');
    expect(screen.getByTestId('task-selection-count').props.children).toBe('1 selected');
    expect(screen.queryByTestId('select-Write report')).toBeNull();

    await fireEvent.press(screen.getByTestId('task-Read book'));
    expect(screen.getByTestId('task-selection-count').props.children).toBe('1 selected');
    await fireEvent(screen.getByTestId('task-Read book'), 'longPress');
    expect(screen.getByTestId('task-selection-count').props.children).toBe('2 selected');
    expect(screen.getByText('Deselect all')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('task-selection-all'));
    expect(screen.queryByTestId('task-selection-toolbar')).toBeNull();
    await fireEvent(screen.getByTestId('task-Write report'), 'longPress');
    await fireEvent.press(screen.getByTestId('task-selection-cancel'));
    expect(screen.queryByTestId('task-selection-toolbar')).toBeNull();
  });

  it('shows the same selection toolbar in Agenda', async () => {
    const today = toLocalDate(new Date());
    await renderWithApp(<TasksScreen />, signedInStore({ tasks: [makeTask({ date: today })] }));
    await fireEvent.press(screen.getByTestId('tasks-mode-agenda'));
    await fireEvent(screen.getByTestId('task-Write report'), 'longPress');
    expect(screen.getByTestId('task-selection-toolbar')).toBeTruthy();
    expect(screen.getByTestId('task-selection-delete')).toBeTruthy();
  });

  it('does not expose selection controls to a child account', async () => {
    const store = signedInStore({ tasks: [makeTask()] });
    store.dispatch(sessionActions.signedIn({ user: { ...USER, role: 'CHILD' }, deviceId: 'device-1' }));
    await renderWithApp(<TasksScreen />, store);

    expect(screen.queryByTestId('task-selection-toolbar')).toBeNull();
  });

  it('waits for explicit confirmation before deleting selected tasks', async () => {
    const store = signedInStore({ tasks: [makeTask()] });
    jest.mocked(global.fetch).mockReset().mockResolvedValue(reply(204));
    await renderWithApp(<TasksScreen />, store);

    await fireEvent(screen.getByTestId('task-Write report'), 'longPress');
    await fireEvent.press(screen.getByTestId('task-selection-delete'));
    expect(global.fetch).not.toHaveBeenCalled();
    expect(screen.getByText('Delete 1 selected task(s)? This cannot be undone.')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('task-selection-confirm-delete'));
    await waitFor(() => expect(store.getState().data.snapshot.tasks).toHaveLength(0));
    expect(global.fetch).toHaveBeenCalled();
  });

  it('keeps task fields open after a network failure and closes only after retry succeeds', async () => {
    jest.mocked(global.fetch)
      .mockReset()
      .mockImplementationOnce(async () => {
        throw new TypeError('Network request failed');
      })
      .mockResolvedValueOnce(reply(204));
    const task = makeTask({ date: '2026-12-08', startTime: '22:00', dueDate: '2026-12-09', dueTime: '04:00' });
    await renderWithApp(<TasksScreen />, signedInStore({ tasks: [task] }));

    await fireEvent.press(screen.getByTestId('task-Write report'));
    await fireEvent.changeText(screen.getByTestId('task-title'), 'Updated overnight task');
    await fireEvent.press(screen.getByTestId('priority-URGENT'));
    await fireEvent.press(screen.getByTestId('task-save'));

    await waitFor(() => expect(screen.getByTestId('task-save-error')).toBeTruthy());
    expect(screen.getByTestId('task-title').props.value).toBe('Updated overnight task');
    expect(screen.getByTestId('priority-URGENT').props.accessibilityState.selected).toBe(true);
    expect(screen.getByText('22:00')).toBeTruthy();
    expect(screen.getByText('04:00')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('task-save'));
    await waitFor(() => expect(screen.queryByTestId('task-title')).toBeNull());
    expect(screen.getByTestId('task-Updated overnight task')).toBeTruthy();
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});
