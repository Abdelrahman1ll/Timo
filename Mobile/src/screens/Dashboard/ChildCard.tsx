import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { api } from '../../shared/api/api';
import type { DashboardChild } from '../../shared/api/types';
import { formatDate, splitMinutes, toLocalDate, toLocalTime } from '../../shared/domain/dates';
import { space } from '../../shared/theme/tokens';
import { AppText, Button, Input } from '../../shared/ui/controls';
import { Notice, Progress, Sheet } from '../../shared/ui/feedback';
import { Card, Row } from '../../shared/ui/layout';
import type { ChildPage } from './logic/useDashboard';
import { PhoneTimeCard } from './PhoneTimeCard';

/** One child, answering in order: are they online, how long on the phone, and are their tasks done. */
export function ChildCard({ child, onOpen }: { child: DashboardChild; onOpen: (page: ChildPage) => void }) {
  const { t, i18n } = useTranslation('dashboard');
  const [authorizeRemoval, authorization] = api.useAuthorizeChildRemovalMutation();
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const time = (m: number) => (m >= 60 ? t('common:duration', splitMinutes(m)) : t('common:minutesShort', { count: m }));
  const when = (at: string) => {
    const date = new Date(at);
    return `${formatDate(toLocalDate(date), i18n.language, { day: 'numeric', month: 'short' })} ${toLocalTime(date)}`;
  };
  const { device, tasks } = child;
  const limit = child.deviceUsageLimit;
  const total = tasks.completed + tasks.pending + tasks.overdue;
  const apps = child.restrictions.filter((rule) => rule.appIdentifier !== '*');

  const authorize = async () => {
    setFailure(null);
    try {
      await authorizeRemoval({ childId: child.id, password }).unwrap();
      setPassword('');
      setAsking(false);
      setSent(true);
    } catch {
      setFailure(t('removalPasswordFailed'));
    }
  };

  return (
    <Card testID={`dashboard-${child.name}`}>
      <View>
        <AppText variant="title">{child.name}</AppText>
        <AppText testID={`connection-${child.id}`} tone={device?.online ? 'teal' : 'coral'}>
          {!device
            ? t('noDevice')
            : device.online
              ? t('online')
              : t('offlineSince', { when: when(device.offlineSince ?? device.lastSeenAt) })}
        </AppText>
      </View>
      {device?.platform === 'ANDROID' && !child.protectionActive && (child.restrictions.length || limit.enabled) ? (
        <Notice tone="coral" message={t('inactive')} />
      ) : null}

      <PhoneTimeCard testID={`phone-time-${child.id}`} usedSec={limit.usedSec ?? child.screenSec} limitMinutes={limit.enabled ? limit.dailyMinutes : null} />

      {child.topApps.length ? (
        <View style={{ gap: space.xs }}>
          <AppText variant="label" tone="muted">{t('topApps')}</AppText>
          {child.topApps.map((app) => (
            <Row key={app.appIdentifier} style={{ justifyContent: 'space-between' }}>
              <AppText>{app.appName}</AppText>
              <AppText tone="muted">{time(Math.round(app.durationSec / 60))}</AppText>
            </Row>
          ))}
        </View>
      ) : null}

      {apps.length ? (
        <View style={{ gap: space.xs }}>
          <AppText variant="label" tone="muted">{t('appRules')}</AppText>
          {apps.map((rule) => (
            <Row key={rule.appIdentifier} style={{ justifyContent: 'space-between' }}>
              <AppText>{rule.appName}</AppText>
              <AppText tone={rule.blocked || !rule.remainingMinutes ? 'coral' : 'muted'}>
                {rule.blocked ? t('blocked') : rule.remainingMinutes ? t('remaining', { time: time(rule.remainingMinutes) }) : t('timeUp')}
              </AppText>
            </Row>
          ))}
        </View>
      ) : null}
      {child.weekViolations ? <AppText tone="coral">{t('violations', { count: child.weekViolations })}</AppText> : null}

      <View style={{ gap: space.xs }}>
        <AppText variant="label" tone="muted">{t('tasksTitle')}</AppText>
        {total ? (
          <>
            <AppText>{t('tasksDone', { done: tasks.completed, total })}</AppText>
            <Progress value={tasks.completed / total} tone="teal" />
            {tasks.overdue ? <AppText tone="coral">{t('tasksOverdue', { count: tasks.overdue })}</AppText> : null}
          </>
        ) : (
          <AppText tone="muted">{t('noTasks')}</AppText>
        )}
      </View>

      <Button testID={`open-tasks-${child.name}`} label={t('openTasks')} onPress={() => onOpen('/child-tasks')} />
      <Button testID={`open-apps-${child.name}`} kind="secondary" label={t('openApps')} onPress={() => onOpen('/child-control')} />
      <Button testID={`open-report-${child.name}`} kind="secondary" label={t('openReport')} onPress={() => onOpen('/child-report')} />

      {device?.removalProtectionActive ? (
        <Button
          testID={`authorize-removal-${child.id}`}
          kind="plain"
          label={t('authorizeRemoval')}
          onPress={() => {
            setFailure(null);
            setSent(false);
            setAsking(true);
          }}
        />
      ) : null}
      {sent ? <Notice testID={`removal-authorized-${child.id}`} tone="teal" message={t('removalAuthorized')} /> : null}
      <Sheet
        visible={asking}
        title={t('authorizeRemoval')}
        onClose={() => {
          setAsking(false);
          setPassword('');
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
          error={failure}
        />
        <Button
          testID={`removal-confirm-${child.id}`}
          label={t('authorizeRemoval')}
          loading={authorization.isLoading}
          disabled={!password}
          onPress={() => void authorize()}
        />
      </Sheet>
    </Card>
  );
}
