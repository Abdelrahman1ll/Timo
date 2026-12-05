import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { SLIDES } from '../logic/useOnboarding';
import { OnboardingArt } from '../OnboardingArt';

describe('OnboardingArt', () => {
  it.each(SLIDES)('draws the %s slide', async (slide) => {
    await renderWithApp(<OnboardingArt slide={slide} />);
    expect(screen.toJSON()).toBeTruthy();
  });
});
