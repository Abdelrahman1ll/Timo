import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { NotificationsScreen } from '../design/NotificationsScreen';
import en from '../locales/en';

describe('NotificationsScreen', () => {
  it('shows empty upcoming and history sections', async () => {
    await renderWithApp(<NotificationsScreen />);
    expect(screen.getByText(en.noUpcoming)).toBeTruthy();
    expect(screen.getByText(en.empty)).toBeTruthy();
  });
});
