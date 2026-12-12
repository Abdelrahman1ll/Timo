import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Capabilities, PermissionKind } from '../../../modules/timo-wellbeing';
import { space } from '../../shared/theme/tokens';
import { AppText, Button } from '../../shared/ui/controls';
import { ListItem, Section } from '../../shared/ui/layout';
import { ParentPasswordSheet } from './ParentPasswordSheet';

/** The removal lock has its own screen; every other permission is listed here. */
type Listed = Exclude<PermissionKind, 'removalGuard'>;
const ANDROID: [Listed, string][] = [
  ['usageAccess', 'usageAccess'],
  ['overlay', 'overlay'],
  ['exactAlarms', 'exactAlarms'],
  ['batteryUnrestricted', 'battery'],
];
/** A child's phone also needs removal protection: Android refuses to uninstall while administrator access is on. */
const ANDROID_CHILD: [Listed, string][] = [...ANDROID, ['deviceAdmin', 'deviceAdmin'], ['uninstallWatch', 'uninstallWatch']];
const IOS: [Listed, string][] = [['usageAccess', 'familyControls']];

export function permissionEntries(platform: string, child = false) {
  return platform === 'ios' ? IOS : child ? ANDROID_CHILD : ANDROID;
}

export function hasMissingPermissions(platform: string, capabilities: Capabilities, child = false) {
  return permissionEntries(platform, child).some(([kind]) => !capabilities[kind]);
}

/** On a child's phone, allowing or changing a permission first asks for the parent's password. */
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
  const [pending, setPending] = useState<PermissionKind | null>(null);
  const request = (kind: PermissionKind) => (child ? setPending(kind) : onGrant(kind));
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
                  <Button kind="plain" label={t('managePermission')} onPress={() => request(kind)} testID={`manage-${kind}`} />
                </View>
              ) : (
                <AppText variant="label" tone="teal">
                  {t('granted')}
                </AppText>
              )
            ) : (
              <Button kind="secondary" label={t('grant')} onPress={() => request(kind)} testID={`grant-${kind}`} />
            )
          }
        />
      ))}
      {pending ? (
        <ParentPasswordSheet
          onClose={() => setPending(null)}
          onApproved={() => {
            setPending(null);
            onGrant(pending);
          }}
        />
      ) : null}
    </Section>
  );
}
