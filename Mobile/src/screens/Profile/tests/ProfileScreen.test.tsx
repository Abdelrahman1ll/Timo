import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderWithApp } from '../../../shared/testing/app';
import { ProfileScreen } from '../design/ProfileScreen';

describe('ProfileScreen', () => {
  it('links to the other pages', async () => {
    await renderWithApp(<ProfileScreen />);
    await fireEvent.press(screen.getByTestId('link-settings'));
    expect(router.push).toHaveBeenCalledWith('/settings');
  });
});
