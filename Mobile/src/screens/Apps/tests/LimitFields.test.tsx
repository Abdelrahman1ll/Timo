import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { LimitFields } from '../LimitFields';
import { toForm } from '../logic/limitForm';

describe('LimitFields', () => {
  it('reports a changed budget', async () => {
    const onChange = jest.fn();
    await renderWithApp(<LimitFields form={toForm()} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('limit-minutes-up'));
    expect(onChange).toHaveBeenCalledWith({ minutes: 65 });
  });

  it('lets a parent enter an exact number of minutes', async () => {
    const onChange = jest.fn();
    await renderWithApp(<LimitFields form={toForm()} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('limit-minutes'));
    const input = screen.getByTestId('limit-minutes-input');
    await fireEvent.changeText(input, '240');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '240' } });
    expect(onChange).toHaveBeenCalledWith({ minutes: 240 });
  });

  it('rejects empty and out-of-range manual values', async () => {
    const onChange = jest.fn();
    await renderWithApp(<LimitFields form={toForm()} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('limit-minutes'));
    const input = screen.getByTestId('limit-minutes-input');
    await fireEvent.changeText(input, '2000');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '2000' } });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a whole number from 5 to 1440 minutes.')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('limit-minutes'));
    const nextInput = screen.getByTestId('limit-minutes-input');
    await fireEvent.changeText(nextInput, '');
    await fireEvent(nextInput, 'submitEditing', { nativeEvent: { text: '' } });
    expect(onChange).not.toHaveBeenCalled();
  });
});
