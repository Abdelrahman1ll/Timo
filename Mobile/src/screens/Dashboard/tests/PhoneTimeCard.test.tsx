import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import en from '../locales/en';
import { PhoneTimeCard } from '../PhoneTimeCard';

describe('PhoneTimeCard', () => {
  it('shows the share used and what is left', async () => {
    await renderWithApp(<PhoneTimeCard usedSec={5400} limitMinutes={120} />);
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByText('1h 30m of 2h 0m')).toBeTruthy();
    expect(screen.getByText('30m left')).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(75);
  });

  it('says when the time has run out', async () => {
    await renderWithApp(<PhoneTimeCard usedSec={9000} limitMinutes={120} />);
    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.getByText(en.timeUp)).toBeTruthy();
  });

  it('draws no bar without a limit', async () => {
    await renderWithApp(<PhoneTimeCard usedSec={null} limitMinutes={null} />);
    expect(screen.getByText(en.noData)).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});
