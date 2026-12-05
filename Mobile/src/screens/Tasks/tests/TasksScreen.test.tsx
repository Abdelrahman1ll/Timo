import { fireEvent, screen } from '@testing-library/react-native';
import { makeTask, renderWithApp, signedInStore } from '../../../shared/testing/app';
import { TasksScreen } from '../design/TasksScreen';

describe('TasksScreen', () => {
  it('opens the editor and switches to the agenda', async () => {
    await renderWithApp(<TasksScreen />, signedInStore({ tasks: [makeTask()] }));
    expect(screen.getByTestId('task-Write report')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('tasks-add'));
    expect(screen.getByTestId('task-title')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sheet-close'));
    await fireEvent.press(screen.getByTestId('tasks-mode-agenda'));
    expect(screen.getByTestId('agenda-next')).toBeTruthy();
  });
});
