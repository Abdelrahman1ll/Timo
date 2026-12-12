import { router } from 'expo-router';
import { AppWindow, Bell, CalendarDays, ChartColumn, LayoutDashboard, Link2, Repeat, Settings, ShieldCheck, Smartphone, Sparkles, Sunrise, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { wellbeing, type PermissionKind } from '../../../../modules/timo-wellbeing';
import { formatDate, toLocalDate, toLocalTime } from '../../../shared/domain/dates';
import { useCapabilities } from '../../../shared/hooks/useUsage';
import { switchToAccount } from '../../../shared/services/accountSwitch';
import { accountVault, type SavedAccount } from '../../../shared/services/secureStorage';
import { useTheme } from '../../../shared/theme/useTheme';
import { AppText, Button } from '../../../shared/ui/controls';
import { ListItem, Screen, Section } from '../../../shared/ui/layout';
import { PermissionList } from '../../ScreenTime/PermissionList';
import { AccountSection } from '../AccountSection';
import { ParentApprovalSheet } from '../ParentApprovalSheet';
import { useProfile } from '../logic/useProfile';

const LINKS = [
  ['apps', '/apps', AppWindow],
  ['calendar', '/calendar', CalendarDays],
  ['routine', '/routine', Sunrise],
  ['habits', '/habits', Repeat],
  ['statistics', '/statistics', ChartColumn],
  ['notifications', '/notifications', Bell],
  ['settings', '/settings', Settings],
  ['aiConnect', '/ai-connect', Sparkles],
] as const;

const FAMILY_LINKS = {
  PARENT: [['dashboard', '/dashboard', LayoutDashboard], ['family', '/family', Users]],
  CHILD: [['connect', '/connect', Link2]],
  ADMIN: [],
} as const;

export function ProfileScreen() {
  const { t, i18n } = useTranslation('profile');
  const { t: tAdmin } = useTranslation('admin');
  const { colors } = useTheme();
  const model = useProfile();
  const { capabilities, refresh } = useCapabilities();
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>([]);

  useEffect(() => {
    void accountVault.list().then(setSavedAccounts);
  }, [model.user?.id]);

  const otherAccounts = savedAccounts.filter((a) => a.user.id !== model.user?.id);
  const hasAdminVault = savedAccounts.some((a) => a.user.role === 'ADMIN');
  const grantPermission = async (kind: PermissionKind) => {
    await wellbeing.requestPermission(kind);
    refresh();
  };
  const synced = (at: string | null) => {
    if (!at) return t('never');
    const date = new Date(at);
    return t('lastSync', { when: `${formatDate(toLocalDate(date), i18n.language, { day: 'numeric', month: 'short' })} ${toLocalTime(date)}` });
  };
  return (
    <Screen testID="profile-screen" title={t('title')} subtitle={model.user?.email}>
      {hasAdminVault && otherAccounts.length ? (
        <Section title={tAdmin('savedAccounts')}>
          {otherAccounts.map((acc) => (
            <ListItem
              key={acc.user.id}
              leading={<ShieldCheck size={20} color={acc.user.role === 'ADMIN' ? colors.primary : colors.muted} />}
              title={acc.user.name}
              subtitle={`${acc.user.email} · ${acc.user.role === 'ADMIN' ? tAdmin('adminLabel') : acc.user.role}`}
              trailing={<Button kind="secondary" label={tAdmin('switchBtn')} onPress={() => void switchToAccount(acc)} testID={`profile-switch-${acc.user.id}`} />}
            />
          ))}
        </Section>
      ) : null}
      <Section title={t('plan')}>
        {[...FAMILY_LINKS[model.user?.role ?? 'PARENT'], ...LINKS.filter(([key]) => model.user?.role !== 'CHILD' || key !== 'aiConnect')].map(([key, route, Icon]) => (
          <ListItem key={key} testID={`link-${key}`} title={t(key)} leading={<Icon size={22} color={colors.primary} />} onPress={() => router.push(route)} />
        ))}
      </Section>
      <Section title={t('devices')}>
        {model.devices.map((d) => (
          <ListItem
            key={d.id}
            leading={<Smartphone size={22} color={colors.muted} />}
            title={d.name}
            subtitle={synced(d.lastSyncAt)}
            trailing={
              d.id === model.deviceId ? (
                <AppText variant="label" tone="teal">
                  {t('thisDevice')}
                </AppText>
              ) : (
                <Button kind="plain" label={t('removeDevice')} loading={model.removingDevice} onPress={() => void model.removeDevice(d.id)} />
              )
            }
          />
        ))}
      </Section>
      {wellbeing.isAvailable && capabilities ? (
        <PermissionList
          platform={Platform.OS}
          capabilities={capabilities}
          child={model.user?.role === 'CHILD'}
          allowManage
          onGrant={(kind) => void grantPermission(kind)}
        />
      ) : null}
      <AccountSection model={model} />
      {model.approval ? (
        <ParentApprovalSheet
          approval={model.approval}
          busy={model.approving}
          error={model.approvalError}
          onConfirm={(password) => void model.approve(password)}
          onClose={model.cancelApproval}
        />
      ) : null}
    </Screen>
  );
}
