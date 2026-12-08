import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { emptyTask } from '../../Tasks/logic/taskForm';
import { TaskForm } from '../TaskForm';

describe('TaskForm', () => {
  it('checks the task before saving it', async () => {
    const onSave = jest.fn();
    await renderWithApp(<TaskForm initial={emptyTask('t', '2026-12-05')} isNew busy={false} failure={null} onSave={onSave} onDelete={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('assign-save'));
    expect(screen.getByTestId('assign-error')).toBeTruthy();
    expect(screen.queryByTestId('assign-delete')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('assign-title'), 'Homework');
    await fireEvent.press(screen.getByTestId('assign-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Homework' }));
  });

  it('shows separate start and due date/time controls', async () => {
    await renderWithApp(<TaskForm initial={emptyTask('t', '2026-12-08')} isNew busy={false} failure={null} onSave={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByTestId('assign-start-date')).toBeTruthy();
    expect(screen.getByTestId('assign-start-time')).toBeTruthy();
    expect(screen.getByTestId('assign-due-date')).toBeTruthy();
    expect(screen.getByTestId('assign-due')).toBeTruthy();
  });
});
