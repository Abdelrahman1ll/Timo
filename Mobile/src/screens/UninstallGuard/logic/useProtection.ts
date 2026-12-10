import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { useAppSelector } from '../../../shared/store/hooks';

/**
 * Switches removal protection on while a child is signed in: with administrator
 * access Android refuses to uninstall, and turning that off asks for the parent's
 * password. A Device Owner phone is additionally locked by Android itself.
 */
export function useProtection() {
  const { t, i18n } = useTranslation('uninstallGuard');
  const child = useAppSelector((s) => s.session.user?.role === 'CHILD');
  const language = i18n.language;
  useEffect(() => {
    if (!child) return;
    void wellbeing.setGuard(true, {
      explain: t('native.explain'),
      warning: t('native.warning'),
      blockedTitle: t('native.blockedTitle'),
      blockedBody: t('native.blockedBody'),
      enterPassword: t('native.enterPassword'),
      back: t('native.back'),
    });
  }, [child, language, t]);
}
