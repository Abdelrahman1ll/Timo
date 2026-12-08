import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { AlarmForm } from '../AlarmForm';
import { emptyAlarm } from '../logic/draft';

describe('AlarmForm', () => {
  it('offers repeating only for an alarm about a task', async () => {
    const onSend = jest.fn();
    const task = {
      id: 't', title: 'Homework', description: null, date: '2026-12-05', dueDate: null, startTime: null, dueTime: null, priority: 'LOW' as const, recurrence: 'NONE' as const,
      recurrenceDays: [], recurrenceEnd: null, completedAt: null, reminders: [], status: 'pending' as const,
    };
    await renderWithApp(<AlarmForm initial={emptyAlarm('2026-12-05')} tasks={[task]} busy={false} failure={null} onSend={onSend} />);
    expect(screen.queryByTestId('alarm-repeat-10')).toBeNull();
    await fireEvent.press(screen.getByTestId('alarm-task-Homework'));
    await fireEvent.press(screen.getByTestId('alarm-repeat-10'));
    await fireEvent.press(screen.getByTestId('alarm-send'));
    expect(onSend).toHaveBeenCalledWith(expect.objectContaining({ title: 'Homework', taskId: 't', repeatMinutes: 10 }));
  });
});
