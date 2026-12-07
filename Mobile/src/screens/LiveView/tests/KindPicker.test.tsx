import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { KindPicker } from '../KindPicker';

describe('KindPicker', () => {
  it('offers screen and camera viewings without standalone microphone', async () => {
    const pick = jest.fn();
    await renderWithApp(<KindPicker onPick={pick} />);
    expect(screen.queryByTestId('live-MICROPHONE')).toBeNull();
    await fireEvent.press(screen.getByTestId('live-CAMERA'));
    expect(pick).toHaveBeenCalledWith('CAMERA');
    expect(screen.getByTestId('live-SCREEN')).toBeTruthy();
  });

  it('leaves out the screen for an iPhone', async () => {
    await renderWithApp(<KindPicker onPick={jest.fn()} screen={false} />);
    expect(screen.queryByTestId('live-SCREEN')).toBeNull();
    expect(screen.getByTestId('live-CAMERA')).toBeTruthy();
  });
});
