import { router } from 'expo-router';
import { Hourglass } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { formatDate, splitMinutes } from '../../../shared/domain/dates';
import { Bars } from '../../../shared/ui/charts';
import { AppText, Button, Input, Segmented, Toggle } from '../../../shared/ui/controls';
import { Empty, Notice, Sheet } from '../../../shared/ui/feedback';
import { Card, ListItem, Screen, Section } from '../../../shared/ui/layout';
import { LimitList } from '../LimitList';
import { useScreenTime } from '../logic/useScreenTime';
import { ParentRules } from '../ParentRules';
import { hasMissingPermissions, PermissionList } from '../PermissionList';

export function ScreenTimeScreen() {
  const { t, i18n } = useTranslation('screenTime');
  const model = useScreenTime();
  const time = (m: number) => (m >= 60 ? t('common:duration', splitMinutes(m)) : t('common:minutesShort', { count: m }));
  return (
    <Screen testID="screen-time-screen" title={t('title')}>
      {!model.child ? <Button label={t('manage')} onPress={() => router.push('/apps')} testID="screen-time-manage" /> : null}
      {!model.available ? <Notice message={t('unavailable')} testID="screen-time-unavailable" /> : null}
      {model.available && model.platform === 'ios' ? <Notice tone="primary" message={t('iosNote')} /> : null}

      <Segmented
        testID="period"
        value={model.period}
        onChange={model.setPeriod}
        options={(['day', 'week', 'month'] as const).map((value) => ({ value, label: t(value) }))}
      />
      <Card>
        <AppText variant="label" tone="muted">
          {t('total')}
        </AppText>
        <AppText variant="numeral" testID="screen-time-total">
          {model.totalMinutes === null ? '–' : time(model.totalMinutes)}
        </AppText>
        {model.daily.length ? (
          <Bars
            format={time}
            data={model.daily.map((d) => ({ key: d.date, label: formatDate(d.date, i18n.language, { weekday: 'narrow' }), value: Math.round(d.durationSec / 60) }))}
          />
        ) : null}
      </Card>

      <ParentRules
        rules={model.parentRules}
        usageMs={model.usageByPackage}
        phoneMs={model.phoneMs}
        measured={model.measured}
        today={model.today}
        icons={model.usageIcons}
        warningPercent={model.warningPercent}
      />

      <Section title={t('remaining')}>
        {model.limits.length ? (
          <LimitList entries={model.limits} measured={model.measured} onAllow={model.allow} />
        ) : (
          <Empty icon={Hourglass} message={t('noLimits')} />
        )}
      </Section>

      {model.available && model.capabilities ? (
        <>
          {!model.child ? (
          <Card>
            <Toggle
              testID="protection"
              label={t('protection')}
              hint={model.managed ? t('protectionManaged') : model.capabilities.monitoring ? t('protectionOn') : t('protectionOff')}
              value={model.capabilities.monitoring}
              onChange={(v) => void model.setProtection(v)}
            />
          </Card>
          ) : null}
          {hasMissingPermissions(model.platform, model.capabilities, model.child) ? (
            <PermissionList platform={model.platform} capabilities={model.capabilities} child={model.child} onGrant={(kind) => void model.grant(kind)} />
          ) : null}
        </>
      ) : null}

      <Section title={t('mostUsed')}>
        {model.apps.length === 0 ? <AppText tone="muted">{t('noUsage')}</AppText> : null}
        {model.apps.map((app) => (
          <ListItem key={app.key} title={app.name} trailing={<AppText tone="muted">{time(app.minutes)}</AppText>} />
        ))}
      </Section>
      <Sheet
        visible={!!model.pendingPermission}
        title={t('parentPassword')}
        onClose={model.closePermissionPrompt}
        closeDisabled={model.verifyingPermission}
      >
        <Input
          label={t('parentPassword')}
          value={model.parentPassword}
          onChangeText={model.setParentPassword}
          secureTextEntry
          testID="permission-parent-password"
          error={model.permissionFailure}
        />
        <Button
          testID="permission-password-confirm"
          label={t('confirm')}
          loading={model.verifyingPermission}
          onPress={() => void model.verifyPermissionPassword()}
        />
      </Sheet>
    </Screen>
  );
}
