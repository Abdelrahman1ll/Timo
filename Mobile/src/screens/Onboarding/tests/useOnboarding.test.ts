import { act } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderLogic, signedOutStore } from '../../../shared/testing/app';
import { SLIDES, useOnboarding } from '../logic/useOnboarding';

describe('useOnboarding', () => {
  it('walks through every slide, then hands over to sign in', async () => {
    const store = signedOutStore();
    const { result } = await renderLogic(useOnboarding, store);
    for (const slide of SLIDES) {
      expect(result.current.slide).toBe(slide);
      await act(async () => result.current.next());
    }
    expect(store.getState().session.onboarded).toBe(true);
    expect(router.replace).toHaveBeenCalledWith('/auth');
  });

  it('can be skipped', async () => {
    const store = signedOutStore();
    const { result } = await renderLogic(useOnboarding, store);
    await act(async () => result.current.skip());
    expect(store.getState().session.onboarded).toBe(true);
  });
});
