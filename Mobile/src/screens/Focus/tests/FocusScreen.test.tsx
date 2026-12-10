import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { FocusScreen } from '../design/FocusScreen';

describe('FocusScreen', () => {
  it('takes a typed length and offers a break that fits it', async () => {
    await renderWithApp(<FocusScreen />);
    await fireEvent.press(screen.getByTestId('preset-custom'));
    await fireEvent.press(screen.getByTestId('focus-minutes'));
    await fireEvent.changeText(screen.getByTestId('focus-minutes-input'), '120');
    await fireEvent(screen.getByTestId('focus-minutes-input'), 'submitEditing');
    expect(screen.getByTestId('break-25')).toBeSelected();
    await fireEvent.press(screen.getByTestId('focus-start'));
    expect(screen.getByTestId('focus-countdown')).toHaveTextContent('120:00');
    await fireEvent.press(screen.getByTestId('focus-stop'));
  });

  it('runs a preset session', async () => {
    await renderWithApp(<FocusScreen />);
    await fireEvent.press(screen.getByTestId('preset-90'));
    await fireEvent.press(screen.getByTestId('focus-start'));
    expect(screen.getByTestId('focus-countdown')).toHaveTextContent('90:00');
    // The countdown has the screen to itself.
    expect(screen.queryByTestId('focus-screen')).toBeNull();
    await fireEvent.press(screen.getByTestId('focus-stop'));
    expect(screen.getByTestId('focus-start')).toBeTruthy();
  });
});
