import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp, signedOutStore } from '../../../shared/testing/app';
import { ForgotPasswordScreen } from '../design/ForgotPasswordScreen';

describe('ForgotPasswordScreen', () => {
  it('starts by asking for the email only', async () => {
    await renderWithApp(<ForgotPasswordScreen />, signedOutStore());
    expect(screen.getByTestId('forgot-email')).toBeTruthy();
    expect(screen.queryByTestId('forgot-code')).toBeNull();
    expect(screen.queryByTestId('forgot-password')).toBeNull();
  });

  it('points at the email when it is not valid', async () => {
    await renderWithApp(<ForgotPasswordScreen />, signedOutStore());
    await fireEvent.press(screen.getByTestId('forgot-send'));
    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy();
  });
});
