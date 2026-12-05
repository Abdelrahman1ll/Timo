import { fireEvent, screen } from '@testing-library/react-native';
import { makeTask, renderWithApp } from '../../../shared/testing/app';
import { AssignedTask } from '../AssignedTask';
import en from '../locales/en';

describe('AssignedTask', () => {
  it('shows the task and offers only completing it', async () => {
    const onToggle = jest.fn();
    const task = { ...makeTask({ description: 'Page 4', date: '2026-12-05', assignedMemberId: 'm1' }), occurrenceDate: '2026-12-05', completed: false };
    await renderWithApp(<AssignedTask task={task} onToggle={onToggle} />);
    expect(screen.getByText('Page 4')).toBeTruthy();
    expect(screen.queryByTestId('task-delete')).toBeNull();
    await fireEvent.press(screen.getByText(en.markDone));
    expect(onToggle).toHaveBeenCalled();
  });
});
