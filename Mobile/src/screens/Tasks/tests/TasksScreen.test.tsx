import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { makeTask, renderWithApp, signedInStore } from '../../../shared/testing/app';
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
