import { useTranslation } from 'react-i18next';
import type { Capabilities, PermissionKind } from '../../../modules/timo-wellbeing';
import { AppText, Button } from '../../shared/ui/controls';
import { ListItem, Section } from '../../shared/ui/layout';

const ANDROID: [PermissionKind, string][] = [
  ['usageAccess', 'usageAccess'],
  ['overlay', 'overlay'],
  ['exactAlarms', 'exactAlarms'],
  ['batteryUnrestricted', 'battery'],
];
/** Only a child's phone is protected from removal. */
const ANDROID_CHILD: [PermissionKind, string][] = [...ANDROID, ['deviceAdmin', 'deviceAdmin']];
const IOS: [PermissionKind, string][] = [['usageAccess', 'familyControls']];

export function PermissionList({
  platform,
  capabilities,
  child = false,
  onGrant,
}: {
  platform: string;
  capabilities: Capabilities;
  child?: boolean;
  onGrant: (kind: PermissionKind) => void;
}) {
  const { t } = useTranslation('screenTime');
  return (
    <Section title={t('permissions')}>
      {(platform === 'ios' ? IOS : child ? ANDROID_CHILD : ANDROID).map(([kind, key]) => (
        <ListItem
          key={kind}
          title={t(key)}
          subtitle={t(`${key}Hint`)}
          trailing={
            capabilities[kind] ? (
              <AppText variant="label" tone="teal">
                {t('granted')}
              </AppText>
            ) : (
              <Button kind="secondary" label={t('grant')} onPress={() => onGrant(kind)} testID={`grant-${kind}`} />
            )
          }
        />
      ))}
    </Section>
  );
}
