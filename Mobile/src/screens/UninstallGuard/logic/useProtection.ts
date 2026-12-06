import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { useAppSelector } from '../../../shared/store/hooks';

/**
 * On a child's phone, keeps Android asking for the parent's password before Timo can be removed.
 * Once switched on it stays on across sign-outs: only the parent's password opens it.
 */
export function useProtection() {
  const { t, i18n } = useTranslation('uninstallGuard');
  const child = useAppSelector((s) => s.session.user?.role === 'CHILD');
  const language = i18n.language;
  useEffect(() => {
    if (!child) return;
    void wellbeing.setGuard(true, {
      title: t('native.title'),
      body: t('native.body'),
      enter: t('native.enter'),
      home: t('native.home'),
      explain: t('native.explain'),
      warning: t('native.warning'),
    });
  }, [child, language, t]);
}
