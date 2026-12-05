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
const IOS: [PermissionKind, string][] = [['usageAccess', 'familyControls']];

export function PermissionList({
  platform,
  capabilities,
  onGrant,
}: {
  platform: string;
  capabilities: Capabilities;
  onGrant: (kind: PermissionKind) => void;
}) {
  const { t } = useTranslation('screenTime');
  return (
    <Section title={t('permissions')}>
      {(platform === 'ios' ? IOS : ANDROID).map(([kind, key]) => (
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
