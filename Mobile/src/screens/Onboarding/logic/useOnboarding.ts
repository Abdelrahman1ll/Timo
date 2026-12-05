import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { applyLanguage } from '../../../shared/i18n';
import { sessionActions } from '../../../shared/store/session';
import { useAppDispatch } from '../../../shared/store/hooks';

export const SLIDES = ['day', 'limits', 'offline'] as const;

export function useOnboarding() {
  const dispatch = useAppDispatch();
  const { i18n } = useTranslation();
  const [index, setIndex] = useState(0);
  const isLast = index === SLIDES.length - 1;

  const finish = () => {
    dispatch(sessionActions.onboardingFinished());
    router.replace('/auth');
  };

  return {
    index,
    slide: SLIDES[index],
    isLast,
    next: () => (isLast ? finish() : setIndex(index + 1)),
    skip: finish,
    switchLanguage: () => void applyLanguage(i18n.language === 'ar' ? 'en' : 'ar', true),
  };
}
