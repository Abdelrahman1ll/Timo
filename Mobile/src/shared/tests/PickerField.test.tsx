import { fireEvent, screen } from '@testing-library/react-native';
import { PickerField } from '../ui/controls';
import { renderWithApp } from '../testing/app';

describe('PickerField', () => {
  it.each([
    [0, 20, '00:20'],
    [4, 30, '04:30'],
    [12, 0, '12:00'],
    [16, 30, '16:30'],
    [22, 0, '22:00'],
  ])('converts picker hour %i:%i to 24-hour time %s', async (hour, minute, expected) => {
    const onChange = jest.fn();
    await renderWithApp(<PickerField testID="task-time" label="Task time" mode="time" value={null} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('task-time'));

    const picker = screen.getByTestId('task-time-native-picker');
    expect(picker.props.is24Hour).toBe(true);
    await fireEvent(picker, 'change', { type: 'set' }, new Date(2026, 11, 9, hour, minute));

    expect(onChange).toHaveBeenCalledWith(expected);
  });
});
