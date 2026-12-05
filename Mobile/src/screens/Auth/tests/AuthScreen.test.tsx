import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp, signedOutStore } from '../../../shared/testing/app';
import { AuthScreen } from '../design/AuthScreen';

describe('AuthScreen', () => {
  it('asks for a name only when creating an account', async () => {
    await renderWithApp(<AuthScreen />, signedOutStore());
    expect(screen.queryByTestId('auth-name')).toBeNull();
    await fireEvent.press(screen.getByTestId('auth-mode-signUp'));
    expect(screen.getByTestId('auth-name')).toBeTruthy();
  });
});
