import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { wellbeing, type PermissionKind } from '../../../modules/timo-wellbeing';
import { useCapabilities } from '../../shared/hooks/useUsage';
import { useAppSelector } from '../../shared/store/hooks';
import { AppText, Button } from '../../shared/ui/controls';
import { Sheet } from '../../shared/ui/feedback';
import { hasMissingPermissions, PermissionList } from './PermissionList';

const SEEN_KEY = 'timo.permissionsPromptSeen';

/** One-time prompt after sign-in when device permissions have not been granted yet. */
export function PermissionsPrompt() {
  const { t } = useTranslation('screenTime');
  const child = useAppSelector((s) => s.session.user?.role === 'CHILD');
  const { capabilities, refresh } = useCapabilities();
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem(SEEN_KEY).then((val) => setSeen(val === '1'));
  }, []);

  const missing = !!capabilities && hasMissingPermissions(Platform.OS, capabilities, child);

  useEffect(() => {
    if (capabilities && !missing && seen === false) {
      setSeen(true);
      void AsyncStorage.setItem(SEEN_KEY, '1');
    }
  }, [capabilities, missing, seen]);

  const dismiss = () => {
    setSeen(true);
    void AsyncStorage.setItem(SEEN_KEY, '1');
  };

  const grant = async (kind: PermissionKind) => {
    await wellbeing.requestPermission(kind);
    refresh();
  };

  const visible = wellbeing.isAvailable && seen === false && missing;
  return (
    <Sheet visible={visible} onClose={dismiss} title={t('permissions')}>
      <AppText tone="muted">{t('permissionsIntro')}</AppText>
      {capabilities ? (
        <PermissionList platform={Platform.OS} capabilities={capabilities} child={child} onGrant={(kind) => void grant(kind)} />
      ) : null}
      <Button kind="plain" label={t('later')} onPress={dismiss} testID="permissions-later" />
    </Sheet>
  );
}
