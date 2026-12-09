import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { useAppSelector } from '../../../shared/store/hooks';

/**
 * Enables Android's Device Owner uninstall policy when the child account is active.
 * Ordinary Device Admin enrollment does not prevent removal.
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
    });
  }, [child, language, t]);
}
