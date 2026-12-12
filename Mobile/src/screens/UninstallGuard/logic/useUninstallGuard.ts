import { router } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';
import { wellbeing, type Capabilities, type PermissionKind } from '../../../../modules/timo-wellbeing';
import { api } from '../../../shared/api/api';
import { useCapabilities } from '../../../shared/hooks/useUsage';
import { useAppSelector } from '../../../shared/store/hooks';

/**
 * Administrator access makes Android refuse to uninstall. The accessibility service closes the
 * screens that would take that away from Timo, and only Timo's; the other two guard the rest.
 */
const NEEDED = ['deviceAdmin', 'uninstallWatch', 'usageAccess', 'overlay'] as const;

/** An iPhone has a single switch: the lock on deleting apps. */
export const missingForGuard = (capabilities: Capabilities): PermissionKind[] => {
  if (Platform.OS === 'ios') return capabilities.uninstallBlocked ? [] : ['removalGuard'];
  return capabilities.deviceOwner && capabilities.uninstallBlocked ? [] : NEEDED.filter((kind) => !capabilities[kind]);
};

export function useUninstallGuard() {
  const { status, user } = useAppSelector((s) => s.session);
  const { capabilities, refresh } = useCapabilities();
  const [verify, verifying] = api.useVerifyRemovalPasswordMutation();
  const [password, setPassword] = useState('');
  const [failure, setFailure] = useState<'wrong' | 'offline' | null>(null);
  const [grantFailed, setGrantFailed] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const missing = capabilities ? missingForGuard(capabilities) : null;
  return {
    mode: status !== 'signedIn' ? ('signedOut' as const) : user?.role !== 'CHILD' ? ('notChild' as const) : ('child' as const),
    deviceOwner: capabilities?.deviceOwner === true && capabilities.uninstallBlocked === true,
    protected: missing?.length === 0,
    missing: missing ?? [],
    ios: Platform.OS === 'ios',
    grantFailed,
    unlocked,
    grant: async (kind: PermissionKind) => {
      setGrantFailed(false);
      setUnlocked(false);
      try {
        await wellbeing.requestPermission(kind);
      } catch {
        // iOS refuses when the phone isn't a child's in Family Sharing, or the parent declines.
        setGrantFailed(true);
      }
      refresh();
    },
    password,
    setPassword,
    failure,
    busy: verifying.isLoading,
    remove: async () => {
      setFailure(null);
      try {
        await verify({ password, action: 'UNINSTALL' }).unwrap();
      } catch (error) {
        setFailure((error as { status?: unknown }).status === 403 ? 'wrong' : 'offline');
        return;
      }
      setPassword('');
      await wellbeing.removeWithParentApproval();
      // iOS has no uninstaller to open: the parent deletes Timo from the home screen.
      if (Platform.OS === 'ios') setUnlocked(true);
      refresh();
    },
    signIn: () => router.replace('/auth'),
    close: () => (router.canGoBack() ? router.back() : router.replace('/')),
  };
}
