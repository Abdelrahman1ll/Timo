import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../shared/api/api';
import { errorMessage } from '../../../shared/api/baseQuery';
import type { Role } from '../../../shared/api/types';
import { notificationsAllowed } from '../../../shared/notifications/scheduler';
import { saveIfAdminContext } from '../../../shared/services/accountSwitch';
import { deviceInfo, timezone } from '../../../shared/services/device';
import { tokenStore } from '../../../shared/services/secureStorage';
import { sessionActions } from '../../../shared/store/session';
import { useAppDispatch, useCommit } from '../../../shared/store/hooks';
import { validate, type AuthErrors, type AuthValues, type Mode } from './validate';

export function useAuth() {
  const dispatch = useAppDispatch();
  const { t, i18n } = useTranslation('auth');
  const commit = useCommit();
  const [login, loginState] = api.useLoginMutation();
  const [register, registerState] = api.useRegisterMutation();
  const [mode, setMode] = useState<Mode>('signIn');
  const [role, setRole] = useState<Role>('PARENT');
  const [values, setValues] = useState<AuthValues>({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState<AuthErrors>({});
  const [failure, setFailure] = useState<string | null>(null);

  const submit = async () => {
    const found = validate(mode, values);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    try {
      const device = await deviceInfo();
      const credentials = { email: values.email.trim(), password: values.password, device };
      const session =
        mode === 'signIn'
          ? await login(credentials).unwrap()
          : await register({ ...credentials, name: values.name.trim(), role, timezone: timezone() }).unwrap();
      await tokenStore.set(session);
      await saveIfAdminContext({
        user: session.user,
        deviceId: session.deviceId,
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      });
      dispatch(sessionActions.signedIn({ user: session.user, deviceId: session.deviceId }));
      // A new account keeps the language it was created in.
      if (mode === 'signUp') commit({ type: 'settings.update', patch: { language: i18n.language === 'ar' ? 'ar' : 'en' } });
      // The root layout registers for push once the session is active.
      await notificationsAllowed(true);
    } catch (error) {
      const { status, error: detail } = (error as { status?: unknown; error?: unknown }) ?? {};
      if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') {
        setFailure(t('errors.network'));
      } else if (status === 'CUSTOM_ERROR' && typeof detail === 'string' && detail.includes('EXPO_PUBLIC_API_URL')) {
        setFailure(t('errors.notConfigured'));
      } else if (status === 403) {
        // The server refuses any other account on a phone linked to a child.
        setFailure(t('errors.linkedPhone'));
      } else {
        setFailure(errorMessage(error) ?? t('errors.generic'));
      }
    }
  };

  return {
    mode,
    role,
    setRole,
    values,
    errors,
    failure,
    busy: loginState.isLoading || registerState.isLoading,
    setMode: (next: Mode) => {
      setMode(next);
      setErrors({});
      setFailure(null);
    },
    set: (key: keyof AuthValues) => (value: string) => setValues((v) => ({ ...v, [key]: value })),
    submit,
  };
}
