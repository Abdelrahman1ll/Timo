import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { space } from '../../../shared/theme/tokens';
import { AppText, Button, Input } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Card, Screen } from '../../../shared/ui/layout';
import { UNLOCK_MINUTES, useUninstallGuard } from '../logic/useUninstallGuard';

/** Opened by the cover Android draws over the screens that could remove Timo from a child's phone. */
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
      ) : !model.canAuthorizeRemoval ? (
        <View style={{ gap: space.lg }}>
          <Notice testID="guard-not-protected" tone="coral" message={t('notProtected')} />
          <Button testID="guard-close" kind="secondary" label={t('close')} onPress={model.close} />
        </View>
      ) : model.unlocked ? (
        <View style={{ gap: space.lg }}>
          <Notice testID="guard-unlocked" tone="teal" message={t('unlocked', { minutes: UNLOCK_MINUTES })} />
          <Button testID="guard-close" label={t('close')} onPress={model.close} />
        </View>
      ) : (
        <View style={{ gap: space.lg }}>
          <Input
            testID="guard-password"
            label={t('password')}
            value={model.password}
            onChangeText={model.setPassword}
            secureTextEntry
            autoComplete="current-password"
            onSubmitEditing={() => void model.submit()}
          />
          {model.failure ? <Notice testID="guard-failure" tone="coral" message={model.failure} /> : null}
          <Button testID="guard-unlock" label={t('unlock')} loading={model.busy} onPress={() => void model.submit()} />
          <Button testID="guard-forgot" kind="plain" label={t('forgot')} onPress={model.forgot} />
        </View>
      )}
    </Screen>
  );
}
