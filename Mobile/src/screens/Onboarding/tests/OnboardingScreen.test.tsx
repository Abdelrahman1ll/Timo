import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp, signedOutStore } from '../../../shared/testing/app';
import { OnboardingScreen } from '../design/OnboardingScreen';
import en from '../locales/en';

describe('OnboardingScreen', () => {
  it('advances to the next slide', async () => {
    await renderWithApp(<OnboardingScreen />, signedOutStore());
    expect(screen.getByText(en.slides.day.title)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('onboarding-next'));
    expect(screen.getByText(en.slides.limits.title)).toBeTruthy();
  });
});
