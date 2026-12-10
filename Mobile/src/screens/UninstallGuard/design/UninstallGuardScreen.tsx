import { useTranslation } from 'react-i18next';
import { AppText, Button, Input } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Card, Screen } from '../../../shared/ui/layout';
import { useUninstallGuard } from '../logic/useUninstallGuard';

/** On a child's phone: sets up removal protection, and lets the parent remove the app with their password. */
export function UninstallGuardScreen() {
  const { t } = useTranslation('uninstallGuard');
  const model = useUninstallGuard();
  return (
    <Screen testID="guard-screen" title={t('title')} subtitle={t('subtitle')} back>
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
        <>
          <Card>
            {model.protected ? (
              <Notice testID="guard-protected" tone="teal" message={t(model.ios ? 'iosActive' : model.deviceOwner ? 'deviceOwnerProtected' : 'active')} />
            ) : (
              <>
                <Notice testID="guard-not-protected" tone="coral" message={t('setup')} />
                {model.missing.map((kind) => (
                  <Button key={kind} testID={`guard-grant-${kind}`} label={t(kind)} onPress={() => void model.grant(kind)} />
                ))}
                {model.grantFailed ? <Notice testID="guard-grant-failed" tone="coral" message={t('iosFamilyNeeded')} /> : null}
              </>
            )}
          </Card>
          {model.unlocked ? <Notice testID="guard-unlocked" tone="teal" message={t('iosUnlocked')} /> : null}
          <Card>
            <AppText variant="heading">{t('removeTitle')}</AppText>
            <Input
              testID="guard-password"
              label={t('password')}
              value={model.password}
              onChangeText={model.setPassword}
              secureTextEntry
              error={model.failure ? t(model.failure) : null}
            />
            <Button testID="guard-remove" kind="danger" label={t('remove')} loading={model.busy} disabled={!model.password} onPress={() => void model.remove()} />
          </Card>
        </>
      )}
    </Screen>
  );
}
