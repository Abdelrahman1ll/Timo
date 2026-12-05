import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { KindPicker } from '../KindPicker';

describe('KindPicker', () => {
  it('offers the three viewings', async () => {
    const pick = jest.fn();
    await renderWithApp(<KindPicker onPick={pick} />);
    await fireEvent.press(screen.getByTestId('live-MICROPHONE'));
    expect(pick).toHaveBeenCalledWith('MICROPHONE');
    expect(screen.getByTestId('live-SCREEN')).toBeTruthy();
  });
});
