import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { toLocalDate } from '../../../shared/domain/dates';
import { makeTask, renderWithApp, signedInStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
import { HomeScreen } from '../design/HomeScreen';

describe('HomeScreen', () => {
  it('lists today and opens the notifications centre', async () => {
    await renderWithApp(<HomeScreen />, signedInStore({ tasks: [makeTask({ date: toLocalDate(new Date()) })] }));
    expect(screen.getByTestId('home-task-Write report')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('home-notifications'));
    expect(router.push).toHaveBeenCalledWith('/notifications');
  });

  it('gives a child the same home dashboard layout', async () => {
    const store = signedInStore();
    store.dispatch(sessionActions.signedIn({ user: { ...USER, role: 'CHILD' }, deviceId: 'device-1' }));
    await renderWithApp(<HomeScreen />, store);
    expect(screen.getByTestId('home-score')).toBeTruthy();
    expect(screen.queryByTestId('child-connection')).toBeNull();
  });
});
