import { useTranslation } from 'react-i18next';
import { AppText, Button } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Card, Screen } from '../../../shared/ui/layout';
import { useUninstallGuard } from '../logic/useUninstallGuard';

/** Shows the child whether Android Device Owner uninstall protection is actually active. */
export function UninstallGuardScreen() {
  const { t } = useTranslation('uninstallGuard');
  const model = useUninstallGuard();
  return (
    <Screen testID="guard-screen" title={t('title')} subtitle={t('subtitle')}>
      {model.mode === 'signedOut' ? (
        <Card>
          <AppText testID="guard-signed-out">{t('signedOut')}</AppText>
          <Button testID="guard-sign-in" label={t('signIn')} onPress={model.signIn} />
        </Card>
      ) : model.mode === 'notChild' ? (
        <Card>
          <AppText testID="guard-not-child">{t('notChild')}</AppText>
          <Button testID="guard-close" kind="secondary" label={t('close')} onPress={model.close} />
        </Card>
      ) : (
        <Card>
          {model.protected ? (
            <Notice testID="guard-protected" tone="teal" message={t('deviceOwnerProtected')} />
          ) : (
            <Notice testID="guard-not-protected" tone="coral" message={t('notProtected')} />
          )}
        </Card>
      )}
    </Screen>
  );
}
