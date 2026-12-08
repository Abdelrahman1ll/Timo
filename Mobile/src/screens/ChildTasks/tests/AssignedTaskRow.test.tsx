import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { AssignedTaskRow } from '../AssignedTaskRow';

describe('AssignedTaskRow', () => {
  it('shows the status and offers a reminder', async () => {
    const onRemind = jest.fn();
    const task = {
      id: 't', title: 'Homework', description: null, date: '2026-12-05', dueDate: '2026-12-06', startTime: '22:00', dueTime: '04:00', priority: 'HIGH' as const, recurrence: 'NONE' as const,
      recurrenceDays: [], recurrenceEnd: null, completedAt: null, reminders: [], status: 'overdue' as const,
    };
    await renderWithApp(<AssignedTaskRow task={task} onPress={jest.fn()} onRemind={onRemind} />);
    expect(screen.getByText(/Overdue/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('remind-Homework'));
    expect(onRemind).toHaveBeenCalled();
  });
});
