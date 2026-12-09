import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { DashboardChild } from '../../shared/api/types';
import { formatDate, splitMinutes, toLocalDate, toLocalTime } from '../../shared/domain/dates';
import { api } from '../../shared/api/api';
import { AppText, Button, Input } from '../../shared/ui/controls';
import { Notice, Progress, Sheet } from '../../shared/ui/feedback';
import { Card } from '../../shared/ui/layout';
import type { ChildPage } from './logic/useDashboard';

export function ChildCard({ child, onOpen }: { child: DashboardChild; onOpen: (page: ChildPage) => void }) {
  const { t, i18n } = useTranslation('dashboard');
  const [authorizeRemoval, authorization] = api.useAuthorizeChildRemovalMutation();
  const [showRemovalAuthorization, setShowRemovalAuthorization] = useState(false);
  const [password, setPassword] = useState('');
  const [removalFailure, setRemovalFailure] = useState<string | null>(null);
  const [removalSent, setRemovalSent] = useState(false);
  const time = (m: number) => (m >= 60 ? t('common:duration', splitMinutes(m)) : t('common:minutesShort', { count: m }));
  const when = (at: string) => {
    const date = new Date(at);
    return `${formatDate(toLocalDate(date), i18n.language, { day: 'numeric', month: 'short' })} ${toLocalTime(date)}`;
  };
  const name = (appIdentifier: string, appName: string) => (appIdentifier === '*' ? t('phone') : appName);
  const comma = i18n.language === 'ar' ? '، ' : ', ';
  const { device } = child;
  const phoneUsage = child.deviceUsageLimit;
  const usedSec = phoneUsage.usedSec ?? child.screenSec;
  const usedMinutes = usedSec === null ? null : Math.floor(usedSec / 60);
  const remainingMinutes = phoneUsage.remainingSec === null ? null : Math.ceil(phoneUsage.remainingSec / 60);
  const enforcementText = t(`enforcement.${phoneUsage.enforcement}`);
  const submitRemovalAuthorization = async () => {
    setRemovalFailure(null);
    try {
      await authorizeRemoval({ childId: child.id, password }).unwrap();
      setPassword('');
      setShowRemovalAuthorization(false);
      setRemovalSent(true);
    } catch {
      setRemovalFailure(t('removalPasswordFailed'));
    }
  };
  return (
    <Card testID={`dashboard-${child.name}`}>
      <AppText variant="title">{child.name}</AppText>
      <AppText tone={device?.online ? 'teal' : 'muted'}>
        {!device
          ? t('noDevice')
          : device.status === 'ACTIVE'
            ? t('online', { device: device.name })
            : device.status === 'UNREACHABLE'
              ? t('unreachable', { device: device.name })
              : t('lastSeen', { device: device.name, when: when(device.lastSeenAt) })}
      </AppText>
      {device ? (
        <AppText tone="muted">
          {t('lastAppCheckIn', { when: when(device.lastSeenAt) })}
          {device.lastSyncAt ? ` · ${t('lastSync', { when: when(device.lastSyncAt) })}` : ''}
        </AppText>
      ) : null}
      {device?.status === 'UNREACHABLE' ? <Notice tone="sun" message={t('unreachableDetail')} /> : null}
      {device?.platform === 'IOS' ? <Notice tone="sun" message={t('iosRemovalLimit')} /> : null}
      {device?.platform === 'ANDROID' && !child.protectionActive && child.restrictions.length ? <Notice tone="coral" message={t('inactive')} /> : null}
      {phoneUsage.enabled ? (
        <>
          <AppText variant="label">{t('deviceUsage')}</AppText>
          <AppText testID={`device-usage-limit-${child.id}`}>
            {t('dailyLimit', { time: phoneUsage.dailyMinutes === null ? t('noDailyLimit') : time(phoneUsage.dailyMinutes) })}
          </AppText>
          <AppText testID={`device-used-time-${child.id}`}>
            {t('usedTime', { time: usedMinutes === null ? t('noData') : time(usedMinutes) })}
          </AppText>
          <AppText testID={`device-remaining-time-${child.id}`}>
            {t('remainingTime', { time: remainingMinutes === null ? t('noDailyLimit') : time(remainingMinutes) })}
          </AppText>
          <AppText tone={phoneUsage.expired ? 'coral' : 'teal'} testID={`device-restriction-status-${child.id}`}>
            {t('restrictionStatus', { status: t('enabled'), enforcement: enforcementText })}
          </AppText>
          <AppText tone={phoneUsage.expired ? 'coral' : 'muted'} testID={`device-expiration-status-${child.id}`}>
            {t('expirationStatus', { status: phoneUsage.expired ? t('expired') : t('notExpired') })}
          </AppText>
          {phoneUsage.dailyMinutes && usedSec !== null ? (
            <Progress value={usedSec / (phoneUsage.dailyMinutes * 60)} tone={phoneUsage.expired ? 'coral' : 'teal'} />
          ) : null}
          {phoneUsage.expired ? <Notice tone="coral" message={t('deviceLimitExpired')} /> : null}
        </>
      ) : (
        <>
          <AppText variant="label">{t('deviceUsage')}</AppText>
          <AppText>{t('restrictionStatus', { status: t('disabled'), enforcement: enforcementText })}</AppText>
          <AppText>{t('usedTime', { time: usedMinutes === null ? t('noData') : time(usedMinutes) })}</AppText>
        </>
      )}
      {device?.platform === 'ANDROID' ? (
        <>
          <Notice
            testID={`removal-protection-${child.id}`}
            tone={device.removalProtectionActive ? 'teal' : 'coral'}
            message={t(device.removalProtectionActive ? 'removalProtected' : 'removalNotProtected')}
          />
          {device.removalProtectionActive ? (
            <Button
              testID={`authorize-removal-${child.id}`}
              kind="danger"
              label={t('authorizeRemoval')}
              onPress={() => {
                setRemovalFailure(null);
                setRemovalSent(false);
                setShowRemovalAuthorization(true);
              }}
            />
          ) : null}
          {removalSent ? <Notice testID={`removal-authorized-${child.id}`} tone="teal" message={t('removalAuthorized')} /> : null}
          <Sheet
            visible={showRemovalAuthorization}
            title={t('authorizeRemoval')}
            onClose={() => {
              if (!authorization.isLoading) {
                setShowRemovalAuthorization(false);
                setPassword('');
              }
            }}
            closeDisabled={authorization.isLoading}
          >
            <AppText tone="muted">{t('removalPasswordPrompt', { child: child.name })}</AppText>
            <Input
              testID={`removal-parent-password-${child.id}`}
              label={t('parentPassword')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="current-password"
              error={removalFailure}
            />
            <Button
              testID={`removal-confirm-${child.id}`}
              label={t('authorizeRemoval')}
              loading={authorization.isLoading}
              disabled={!password}
              onPress={() => void submitRemovalAuthorization()}
            />
          </Sheet>
        </>
      ) : null}
      <AppText variant="label" tone="muted">
        {t('screen')}
      </AppText>
      <AppText variant="numeral">{child.screenSec === null ? t('noData') : time(Math.round(child.screenSec / 60))}</AppText>
      {child.topApps.length ? <AppText>{t('topApps', { apps: child.topApps.map((a) => `${a.appName} (${time(Math.round(a.durationSec / 60))})`).join(comma) })}</AppText> : null}
      {child.restrictions.map((rule) => (
        <AppText key={rule.appIdentifier} tone={rule.blocked || !rule.remainingMinutes ? 'coral' : 'ink'}>
          {rule.blocked
            ? t('blocked', { app: name(rule.appIdentifier, rule.appName) })
            : t('left', { app: name(rule.appIdentifier, rule.appName), time: time(rule.remainingMinutes) })}
        </AppText>
      ))}
      {child.weekViolations ? <AppText tone="coral">{t('violations', { count: child.weekViolations })}</AppText> : null}
      <AppText>{t('tasks', child.tasks)}</AppText>
      <Progress value={child.tasks.percentage / 100} tone="teal" />
      {child.alarms.waiting || child.alarms.unconfirmed ? <AppText tone="muted">{t('alarms', child.alarms)}</AppText> : null}
      <Button testID={`open-report-${child.name}`} label={t('openReport')} onPress={() => onOpen('/child-report')} />
      <Button testID={`open-apps-${child.name}`} kind="secondary" label={t('openApps')} onPress={() => onOpen('/child-control')} />
      <Button testID={`open-tasks-${child.name}`} kind="secondary" label={t('openTasks')} onPress={() => onOpen('/child-tasks')} />
    </Card>
  );
}
