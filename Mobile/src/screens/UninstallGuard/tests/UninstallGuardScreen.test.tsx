import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp, signedInStore, signedOutStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
import { UninstallGuardScreen } from '../design/UninstallGuardScreen';

describe('UninstallGuardScreen', () => {
  it('asks a child for the parent’s password, with a way out if it was forgotten', async () => {
    const store = signedInStore();
    store.dispatch(sessionActions.userUpdated({ ...USER, role: 'CHILD' }));
    await renderWithApp(<UninstallGuardScreen />, store);
    expect(screen.getByTestId('guard-password')).toBeTruthy();
    expect(screen.getByTestId('guard-forgot')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('guard-unlock'));
    expect(await screen.findByTestId('guard-failure')).toBeTruthy();
  });

  it('sends someone who is signed out to sign in first', async () => {
    await renderWithApp(<UninstallGuardScreen />, signedOutStore());
    expect(screen.getByTestId('guard-signed-out')).toBeTruthy();
    expect(screen.queryByTestId('guard-password')).toBeNull();
  });

  it('is not for a parent’s phone', async () => {
    await renderWithApp(<UninstallGuardScreen />, signedInStore());
    expect(screen.getByTestId('guard-not-child')).toBeTruthy();
  });
});
