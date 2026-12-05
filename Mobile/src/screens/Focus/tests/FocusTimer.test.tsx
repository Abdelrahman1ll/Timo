import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { FocusTimer } from '../FocusTimer';
import { startFocus } from '../logic/session';

describe('FocusTimer', () => {
  it('shows the time left and stops', async () => {
    const onStop = jest.fn();
    await renderWithApp(<FocusTimer focus={startFocus('f', 25, 5, [], 0)} remainingMs={90_000} onStop={onStop} />);
    expect(screen.getByTestId('focus-countdown')).toHaveTextContent('01:30');
    await fireEvent.press(screen.getByTestId('focus-stop'));
    expect(onStop).toHaveBeenCalled();
  });
});
