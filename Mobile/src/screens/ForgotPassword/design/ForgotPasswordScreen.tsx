import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { space } from '../../../shared/theme/tokens';
import { AppText, Button, Input } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Screen } from '../../../shared/ui/layout';
import { useForgotPassword } from '../logic/useForgotPassword';

export function ForgotPasswordScreen() {
  const { t } = useTranslation('forgotPassword');
  const model = useForgotPassword();
  const error = (key: 'email' | 'code' | 'password' | 'confirm') => {
    const found = model.errors[key];
    return found ? t(`errors.${found}`) : null;
  };
  return (
    <Screen
      testID="forgot-screen"
      back
      title={t('title')}
      subtitle={model.step === 'email' ? t('emailSubtitle') : model.step === 'code' ? t('codeSubtitle') : undefined}
    >
      <View style={{ gap: space.lg }}>
        {model.step === 'done' ? (
          <>
            <Notice testID="forgot-done" tone="teal" message={t('done')} />
            <Button testID="forgot-finish" label={t('finish')} onPress={model.finish} />
          </>
        ) : (
          <>
            {model.step === 'email' ? (
              <Input
                testID="forgot-email"
                label={t('email')}
                value={model.email}
                onChangeText={model.setEmail}
                error={error('email')}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                onSubmitEditing={() => void model.sendCode()}
              />
            ) : (
              <>
                {model.notice ? <Notice testID="forgot-sent" tone="primary" message={model.notice} /> : null}
                <AppText tone="muted">{model.email.trim()}</AppText>
                <Input
                  testID="forgot-code"
                  label={t('code')}
                  value={model.code}
                  onChangeText={model.setCode}
                  error={error('code')}
                  keyboardType="number-pad"
                  maxLength={6}
                  autoComplete="one-time-code"
                />
                <Input
                  testID="forgot-password"
                  label={t('newPassword')}
                  value={model.password}
                  onChangeText={model.setPassword}
                  error={error('password')}
                  secureTextEntry
                  autoComplete="new-password"
                />
                <Input
                  testID="forgot-confirm"
                  label={t('confirmPassword')}
                  value={model.confirm}
                  onChangeText={model.setConfirm}
                  error={error('confirm')}
                  secureTextEntry
                  autoComplete="new-password"
                  onSubmitEditing={() => void model.submit()}
                />
              </>
            )}
            {model.failure ? <Notice testID="forgot-failure" tone="coral" message={model.failure} /> : null}
            {model.step === 'email' ? (
              <Button testID="forgot-send" label={t('sendCode')} loading={model.busy} onPress={() => void model.sendCode()} />
            ) : (
              <>
                <Button testID="forgot-submit" label={t('reset')} loading={model.busy} onPress={() => void model.submit()} />
                <Button testID="forgot-resend" kind="secondary" label={t('resend')} onPress={() => void model.sendCode()} />
                <Button testID="forgot-change-email" kind="plain" label={t('changeEmail')} onPress={model.useAnotherEmail} />
              </>
            )}
          </>
        )}
      </View>
    </Screen>
  );
}
