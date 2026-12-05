import { fireEvent, screen } from '@testing-library/react-native';
import { makeTask, renderWithApp } from '../../../shared/testing/app';
import type { ChildHome } from '../logic/useChildHome';
import { Schedule } from '../Schedule';

const model = {
  today: '2026-12-05', rules: [], phoneBlocked: false, phoneTime: null, enforcement: 'ok', measured: false,
  usageByPackage: {}, phoneMs: 0, connection: undefined, schedule: [], overdue: [], work: { done: 0, count: 0, coming: [] },
  toggle: jest.fn(),
} as unknown as ChildHome;

describe('Schedule', () => {
  it('shows progress and ticks a task off', async () => {
    const task = { ...makeTask({ assignedMemberId: 'm' }), occurrenceDate: model.today, completed: false };
    await renderWithApp(
      <Schedule model={{ ...model, schedule: [{ kind: 'task', key: task.id, time: '09:00', task }], work: { done: 0, count: 1, coming: [] } }} />,
    );
    expect(screen.getByText('0 of 1 tasks from your parent done')).toBeTruthy();
    expect(screen.getByText('09:00 \u00b7 From your parent')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('child-check-Write report'));
    expect(model.toggle).toHaveBeenCalledWith(task);
  });
});
