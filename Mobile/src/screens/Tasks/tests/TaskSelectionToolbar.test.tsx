import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { TaskSelectionToolbar } from '../TaskSelectionToolbar';

describe('TaskSelectionToolbar', () => {
  it('requires confirmation and keeps the selection when deletion is cancelled', async () => {
    const onDelete = jest.fn(async () => true);
    await renderWithApp(
      <TaskSelectionToolbar
        count={2}
        allSelected={true}
        busy={false}
        failure={null}
        onToggleAll={jest.fn()}
        onCancel={jest.fn()}
        onDelete={onDelete}
      />,
    );

    await fireEvent.press(screen.getByTestId('task-selection-delete'));
    expect(screen.getByText('Delete 2 selected task(s)? This cannot be undone.')).toBeTruthy();
    expect(onDelete).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('task-selection-keep'));
    expect(onDelete).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('task-selection-delete'));
    await fireEvent.press(screen.getByTestId('task-selection-confirm-delete'));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
