import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Capabilities, PermissionKind } from '../../../modules/timo-wellbeing';
import { space } from '../../shared/theme/tokens';
import { AppText, Button } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';
import { ListItem, Section } from '../../shared/ui/layout';

const ANDROID: [PermissionKind, string][] = [
  ['usageAccess', 'usageAccess'],
  ['overlay', 'overlay'],
  ['exactAlarms', 'exactAlarms'],
  ['batteryUnrestricted', 'battery'],
];
/** Device Administrator is not a security boundary; real uninstall blocking requires Device Owner enrollment. */
const ANDROID_CHILD = ANDROID;
const IOS: [PermissionKind, string][] = [['usageAccess', 'familyControls']];

export function permissionEntries(platform: string, child = false) {
  return platform === 'ios' ? IOS : child ? ANDROID_CHILD : ANDROID;
}

export function hasMissingPermissions(platform: string, capabilities: Capabilities, child = false) {
  return permissionEntries(platform, child).some(([kind]) => !capabilities[kind]);
}

export function PermissionList({
  platform,
  capabilities,
  child = false,
  allowManage = false,
  onGrant,
}: {
  platform: string;
  capabilities: Capabilities;
  child?: boolean;
  allowManage?: boolean;
  onGrant: (kind: PermissionKind) => void;
}) {
  const { t } = useTranslation('screenTime');
  return (
    <Section title={t('permissions')}>
      {permissionEntries(platform, child).map(([kind, key]) => (
        <ListItem
          key={kind}
          title={t(key)}
          subtitle={t(`${key}Hint`)}
          trailing={
            capabilities[kind] ? (
              allowManage ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <AppText variant="label" tone="teal">
                    {t('granted')}
                  </AppText>
                  <Button kind="plain" label={t('managePermission')} onPress={() => onGrant(kind)} testID={`manage-${kind}`} />
                </View>
              ) : (
                <AppText variant="label" tone="teal">
                  {t('granted')}
                </AppText>
              )
            ) : (
              <Button kind="secondary" label={t('grant')} onPress={() => onGrant(kind)} testID={`grant-${kind}`} />
            )
          }
        />
      ))}
      {child ? (
        <Notice
          testID="uninstall-protection-status"
          tone={
            platform === 'android' && capabilities.deviceOwner && capabilities.uninstallBlocked && capabilities.servicesProtected
              ? 'teal'
              : 'coral'
          }
          message={t(
            platform === 'ios'
              ? 'iosRemovalLimit'
              : platform === 'android' && capabilities.deviceOwner && capabilities.uninstallBlocked && capabilities.servicesProtected
                ? 'deviceOwnerProtected'
                : 'deviceOwnerRequired',
          )}
        />
      ) : null}
    </Section>
  );
}
