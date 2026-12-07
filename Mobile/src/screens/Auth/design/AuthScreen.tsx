import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { Keyboard, View } from 'react-native';
import { space } from '../../../shared/theme/tokens';
import { Button, Field, Input, Segmented } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Screen } from '../../../shared/ui/layout';
import { useAuth } from '../logic/useAuth';

export function AuthScreen() {
  const { t } = useTranslation('auth');
  const { mode, role, setRole, values, errors, failure, busy, setMode, set, submit } = useAuth();
  const error = (key: 'name' | 'email' | 'password' | 'confirmPassword') => (errors[key] ? t(`errors.${key}`) : null);
  const handleSubmit = () => {
    Keyboard.dismiss();
    void submit();
  };
  return (
    <Screen testID="auth-screen" title={mode === 'signIn' ? t('welcome') : t('create')} subtitle={t('subtitle')}>
      <Segmented
        testID="auth-mode"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'signIn', label: t('signIn') },
          { value: 'signUp', label: t('signUp') },
        ]}
      />
      <View style={{ gap: space.lg }}>
        {mode === 'signUp' ? (
          <Field label={t('role')}>
            <Segmented
              testID="auth-role"
              value={role}
              onChange={setRole}
              options={[
                { value: 'PARENT', label: t('parent') },
                { value: 'CHILD', label: t('child') },
              ]}
            />
          </Field>
        ) : null}
        {mode === 'signUp' ? (
          <Input testID="auth-name" label={t('name')} value={values.name} onChangeText={set('name')} error={error('name')} autoComplete="name" />
        ) : null}
        <Input
          testID="auth-email"
          label={t('email')}
          value={values.email}
          onChangeText={set('email')}
          error={error('email')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
        />
        <Input
          testID="auth-password"
          label={t('password')}
          value={values.password}
          onChangeText={set('password')}
          error={error('password')}
          secureTextEntry
          autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
          returnKeyType={mode === 'signIn' ? 'done' : 'next'}
          onSubmitEditing={mode === 'signIn' ? handleSubmit : undefined}
        />
        {mode === 'signUp' ? (
          <Input
            testID="auth-confirm-password"
            label={t('confirmPassword')}
            value={values.confirmPassword}
            onChangeText={set('confirmPassword')}
            error={error('confirmPassword')}
            secureTextEntry
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />
        ) : null}
        <Button testID="auth-submit" label={mode === 'signIn' ? t('signIn') : t('signUp')} onPress={handleSubmit} loading={busy} />
        {failure ? <Notice testID="auth-failure" tone="coral" message={failure} /> : null}
        {mode === 'signIn' ? (
          <Button testID="auth-forgot" kind="plain" label={t('forgot')} onPress={() => router.push('/forgot-password')} />
        ) : null}
      </View>
    </Screen>
  );
}
