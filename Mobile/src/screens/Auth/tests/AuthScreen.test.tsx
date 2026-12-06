import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderWithApp, signedOutStore } from '../../../shared/testing/app';
import { AuthScreen } from '../design/AuthScreen';

describe('AuthScreen', () => {
  it('lets a new account be a parent or a child', async () => {
    await renderWithApp(<AuthScreen />, signedOutStore());
    expect(screen.queryByTestId('auth-role-CHILD')).toBeNull();
    await fireEvent.press(screen.getByTestId('auth-mode-signUp'));
    await fireEvent.press(screen.getByTestId('auth-role-CHILD'));
    expect(screen.getByTestId('auth-role-CHILD').props.accessibilityState.selected).toBe(true);
  });

  it('asks for a name and password confirmation only when creating an account', async () => {
    await renderWithApp(<AuthScreen />, signedOutStore());
    expect(screen.queryByTestId('auth-name')).toBeNull();
    expect(screen.queryByTestId('auth-confirm-password')).toBeNull();
    await fireEvent.press(screen.getByTestId('auth-mode-signUp'));
    expect(screen.getByTestId('auth-name')).toBeTruthy();
    expect(screen.getByTestId('auth-confirm-password')).toBeTruthy();
  });

  it('offers a way back in to someone who forgot their password', async () => {
    await renderWithApp(<AuthScreen />, signedOutStore());
    await fireEvent.press(screen.getByTestId('auth-forgot'));
    expect(router.push).toHaveBeenCalledWith('/forgot-password');
    await fireEvent.press(screen.getByTestId('auth-mode-signUp'));
    expect(screen.queryByTestId('auth-forgot')).toBeNull();
  });
});
