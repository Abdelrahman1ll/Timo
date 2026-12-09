import { router } from 'expo-router';
import { useCapabilities } from '../../../shared/hooks/useUsage';
import { useAppSelector } from '../../../shared/store/hooks';

export function useUninstallGuard() {
  const { status, user } = useAppSelector((s) => s.session);
  const { capabilities } = useCapabilities();
  return {
    mode: status !== 'signedIn' ? ('signedOut' as const) : user?.role !== 'CHILD' ? ('notChild' as const) : ('child' as const),
    protected: capabilities?.deviceOwner === true && capabilities.uninstallBlocked === true,
    signIn: () => router.replace('/auth'),
    close: () => (router.canGoBack() ? router.back() : router.replace('/')),
  };
}
