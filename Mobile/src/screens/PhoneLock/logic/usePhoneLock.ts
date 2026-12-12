import { router } from 'expo-router';
import { useState } from 'react';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { api } from '../../../shared/api/api';
import { useAppSelector } from '../../../shared/store/hooks';

export const minutesUntilMidnight = (now = new Date()) =>
  Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()) / 60_000);

export function usePhoneLock() {
  const child = useAppSelector((s) => s.session.user?.role === 'CHILD');
  const [verify, verifying] = api.useVerifyRemovalPasswordMutation();
  const [password, setPassword] = useState('');
  const [failure, setFailure] = useState<'wrong' | 'offline' | null>(null);
  const [opened, setOpened] = useState(false);
  return {
    child,
    password,
    setPassword,
    failure,
    opened,
    busy: verifying.isLoading,
    open: async (minutes: number) => {
      setFailure(null);
      try {
        await verify({ password, action: 'PHONE_UNLOCK' }).unwrap();
      } catch (error) {
        setFailure((error as { status?: unknown }).status === 403 ? 'wrong' : 'offline');
        return;
      }
      setPassword('');
      await wellbeing.unlockPhone(minutes);
      setOpened(true);
    },
    close: () => (router.canGoBack() ? router.back() : router.replace('/')),
  };
}
