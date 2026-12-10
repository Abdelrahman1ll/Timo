import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { wellbeing } from '../../../modules/timo-wellbeing';
import { useCapabilities } from '../../shared/hooks/useUsage';
import { Notice } from '../../shared/ui/feedback';
import { missingForGuard } from './logic/useUninstallGuard';

/** Shown on a child's home until removal protection is fully set up. */
export function GuardBanner() {
  const { t } = useTranslation('uninstallGuard');
  const { capabilities } = useCapabilities();
  // Needs the native module: absent on web and in Expo Go.
  if (!wellbeing.isAvailable || !capabilities || !missingForGuard(capabilities).length) return null;
  return (
    <Notice testID="guard-banner" tone="coral" message={t('banner')} actionLabel={t('bannerAction')} onAction={() => router.push('/uninstall-guard')} />
  );
}
