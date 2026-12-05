import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { DayHero } from '../DayHero';
import en from '../locales/en';

describe('DayHero', () => {
  it('shows the score', async () => {
    await renderWithApp(<DayHero score={72} blocks={[]} nowMinutes={600} />);
    expect(screen.getByTestId('home-score')).toHaveTextContent('72');
  });

  it('explains a missing score instead of inventing one', async () => {
    await renderWithApp(<DayHero score={null} blocks={[]} nowMinutes={600} />);
    expect(screen.getByText(en.noScore)).toBeTruthy();
  });
});
