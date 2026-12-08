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
