import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderWithApp } from '../../../shared/testing/app';
import { DashboardScreen } from '../design/DashboardScreen';
import en from '../locales/en';

describe('DashboardScreen', () => {
  it('invents no children and leads to the family settings', async () => {
    await renderWithApp(<DashboardScreen />);
    expect(screen.getByText(en.title)).toBeTruthy();
    expect(screen.queryByText(en.openReport)).toBeNull();
    await fireEvent.press(screen.getByTestId('dashboard-family'));
    expect(router.push).toHaveBeenCalledWith('/family');
  });
});
