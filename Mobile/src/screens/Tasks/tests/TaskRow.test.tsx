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
});
