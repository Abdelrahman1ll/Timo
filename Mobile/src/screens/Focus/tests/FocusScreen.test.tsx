import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { FocusScreen } from '../design/FocusScreen';

describe('FocusScreen', () => {
  it('runs a preset session', async () => {
    await renderWithApp(<FocusScreen />);
    await fireEvent.press(screen.getByTestId('preset-90'));
    await fireEvent.press(screen.getByTestId('focus-start'));
    expect(screen.getByTestId('focus-countdown')).toHaveTextContent('90:00');
    await fireEvent.press(screen.getByTestId('focus-stop'));
    expect(screen.getByTestId('focus-start')).toBeTruthy();
  });
});
