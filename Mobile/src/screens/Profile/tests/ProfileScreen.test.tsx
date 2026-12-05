import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { sessionActions } from '../../../shared/store/session';
import { renderWithApp, signedInStore, USER } from '../../../shared/testing/app';
import { ProfileScreen } from '../design/ProfileScreen';

describe('ProfileScreen', () => {
  it('offers a child the way to connect rather than a family to manage', async () => {
    const store = signedInStore();
    store.dispatch(sessionActions.userUpdated({ ...USER, role: 'CHILD' } as never));
    await renderWithApp(<ProfileScreen />, store);
    expect(screen.queryByTestId('link-family')).toBeNull();
    expect(screen.queryByTestId('link-dashboard')).toBeNull();
    await fireEvent.press(screen.getByTestId('link-connect'));
    expect(router.push).toHaveBeenCalledWith('/connect');
  });

  it('leads a parent to the dashboard', async () => {
    await renderWithApp(<ProfileScreen />);
    await fireEvent.press(screen.getByTestId('link-dashboard'));
    expect(router.push).toHaveBeenCalledWith('/dashboard');
  });

  it('links to the other pages', async () => {
    await renderWithApp(<ProfileScreen />);
    await fireEvent.press(screen.getByTestId('link-settings'));
    expect(router.push).toHaveBeenCalledWith('/settings');
  });
});
