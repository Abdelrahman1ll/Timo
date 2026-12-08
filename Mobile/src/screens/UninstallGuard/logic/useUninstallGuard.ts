import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { api } from '../../../shared/api/api';
import { useCapabilities } from '../../../shared/hooks/useUsage';
import { useAppSelector } from '../../../shared/store/hooks';

/** How long the removal screens stay open after the parent's password was right. Keep in step with Guard.kt. */
export const UNLOCK_MINUTES = 5;

export function useUninstallGuard() {
  const { t } = useTranslation('uninstallGuard');
  const { status, user } = useAppSelector((s) => s.session);
  const { capabilities } = useCapabilities();
  const [verify, state] = api.useVerifyParentPasswordMutation();
  const [password, setPassword] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  const submit = async () => {
    setFailure(null);
    if (!password) return setFailure(t('errors.empty'));
    if (!capabilities?.deviceOwner) return setFailure(t('errors.notManaged'));
    try {
      await verify({ password }).unwrap();
      await wellbeing.unlockGuard();
      setPassword('');
      setUnlocked(true);
    } catch (error) {
      const code = (error as { status?: unknown }).status;
      setFailure(
        code === 403 ? t('errors.wrong') : code === 429 ? t('errors.tooMany') : code === 'FETCH_ERROR' ? t('errors.network') : t('errors.generic'),
      );
    }
  };

  return {
    mode: status !== 'signedIn' ? ('signedOut' as const) : user?.role !== 'CHILD' ? ('notChild' as const) : ('child' as const),
    password,
    setPassword,
    failure,
    unlocked,
    busy: state.isLoading,
    canAuthorizeRemoval: capabilities?.deviceOwner === true,
    submit,
    forgot: () => router.push('/forgot-password'),
    signIn: () => router.replace('/auth'),
    close: () => (router.canGoBack() ? router.back() : router.replace('/')),
  };
}
