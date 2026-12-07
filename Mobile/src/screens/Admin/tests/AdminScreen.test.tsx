import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { AdminScreen } from '../design/AdminScreen';

describe('AdminScreen', () => {
  it('renders the admin console screen and search', async () => {
    await renderWithApp(<AdminScreen />);
    expect(screen.getByTestId('admin-screen')).toBeTruthy();
    expect(screen.getByTestId('admin-search')).toBeTruthy();
    expect(screen.getByTestId('admin-account-btn')).toBeTruthy();
  });
});
