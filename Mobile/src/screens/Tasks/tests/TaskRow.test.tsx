import { fireEvent, screen } from '@testing-library/react-native';
import { makeTask, renderWithApp } from '../../../shared/testing/app';
import { TaskRow } from '../TaskRow';

describe('TaskRow', () => {
  it('toggles from its checkbox', async () => {
    const onToggle = jest.fn();
    const task = { ...makeTask({ startTime: '09:00' }), occurrenceDate: '2026-12-05', completed: false };
    await renderWithApp(<TaskRow task={task} onToggle={onToggle} onPress={jest.fn()} />);
    expect(screen.getByText('09:00')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('check-Write report'));
    expect(onToggle).toHaveBeenCalled();
  });

  it('keeps completion separate from long-press selection without a selection indicator', async () => {
    const onToggle = jest.fn();
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    const task = { ...makeTask(), occurrenceDate: '2026-12-05', completed: false };
    await renderWithApp(
      <TaskRow
        task={task}
        onToggle={onToggle}
        onPress={onPress}
        selected={true}
        onLongPress={onLongPress}
      />,
    );
    expect(screen.queryByTestId('select-Write report')).toBeNull();
    expect(screen.queryByTestId('selection-dot-Write report')).toBeNull();

    await fireEvent.press(screen.getByTestId('check-Write report'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();

    await fireEvent(screen.getByTestId('task-Write report'), 'longPress');
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  it('shows both dates for a task that crosses midnight', async () => {
    const task = {
      ...makeTask({ date: '2026-12-08', dueDate: '2026-12-09', startTime: '22:00', dueTime: '04:00' }),
      occurrenceDate: '2026-12-08',
      completed: false,
    };
    await renderWithApp(<TaskRow task={task} showDate onToggle={jest.fn()} onPress={jest.fn()} />);
    expect(screen.getByText(/22:00 → 9 Dec 04:00/)).toBeTruthy();
  });
});
