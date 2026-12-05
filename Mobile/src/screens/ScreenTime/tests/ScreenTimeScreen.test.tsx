import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderWithApp } from '../../../shared/testing/app';
import { ScreenTimeScreen } from '../design/ScreenTimeScreen';

describe('ScreenTimeScreen', () => {
  it('says monitoring is unavailable and links to app limits', async () => {
    await renderWithApp(<ScreenTimeScreen />);
    expect(screen.getByTestId('screen-time-unavailable')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('screen-time-manage'));
    expect(router.push).toHaveBeenCalledWith('/apps');
  });
});
