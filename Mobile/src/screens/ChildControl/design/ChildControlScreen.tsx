import { useTranslation } from 'react-i18next';
import { formatDate, splitMinutes, toLocalDate, toLocalTime } from '../../../shared/domain/dates';
import { allowanceFor } from '../../../shared/domain/limits';
import { AppText, Button, Input, Segmented } from '../../../shared/ui/controls';
import { Notice, Sheet } from '../../../shared/ui/feedback';
import { Card, Screen, Section } from '../../../shared/ui/layout';
import { PhoneTimeCard } from '../../Dashboard/PhoneTimeCard';
import { AppRow } from '../AppRow';
import { useChildControl } from '../logic/useChildControl';
import { RuleEditor } from '../RuleEditor';

export function ChildControlScreen() {
  const { t, i18n } = useTranslation('childControl');
  const model = useChildControl();
  const { data, target } = model;
  const time = (m: number) => (m >= 60 ? t('common:duration', splitMinutes(m)) : t('common:minutesShort', { count: m }));
  const when = (at: string) => {
    const date = new Date(at);
    return `${formatDate(toLocalDate(date), i18n.language, { day: 'numeric', month: 'short' })} ${toLocalTime(date)}`;
  };
  const childLink = <Button testID="child-tasks-open" label={t('tasksAndAlarms')} onPress={model.openTasks} />;
  return (
    <Screen testID="child-control-screen" back title={data?.childName ?? t('title')} subtitle={data ? t('title') : undefined}>
      {model.offline ? <Notice testID="control-offline" message={t('offline')} /> : null}
      {model.failure && !target ? <Notice testID="control-failure" tone="coral" message={model.failure} /> : null}
      {childLink}
      <Button testID="child-live-open" kind="secondary" label={t('liveView')} onPress={model.openLive} />
      {data ? (
        <>
          {data.platform === 'IOS' ? <Notice message={t('ios')} /> : !data.protectionActive ? <Notice testID="inactive" tone="coral" message={t('inactive')} /> : null}
          <Card>
            <AppText variant="label" tone="muted">
              {t('today')}
            </AppText>
            <AppText variant="numeral" testID="child-total">
              {time(Math.round(data.totalSec / 60))}
            </AppText>
            <AppText variant="caption" tone="muted">
              {data.lastSyncAt ? t('updated', { when: when(data.lastSyncAt) }) : t('never')}
            </AppText>
          </Card>
          <Card>
            <AppText variant="heading">{t('phone')}</AppText>
            <PhoneTimeCard
              testID="phone-time"
              usedSec={data.totalSec}
              limitMinutes={data.phoneRule ? (data.phoneRule.blocked ? 0 : allowanceFor(data.phoneRule, model.today)) : null}
            />
            <AppText tone="muted">{t('phoneHint')}</AppText>
            <Button testID="phone-rule" kind="secondary" label={t('edit')} onPress={() => model.open({ appIdentifier: '*', name: t('phone'), rule: data.phoneRule })} />
          </Card>
          <Section title={t('apps')}>
            {data.apps.length ? <Input testID="app-search" label={t('search')} value={model.search} onChangeText={model.setSearch} /> : <AppText tone="muted">{t('noApps')}</AppText>}
            {data.apps.length ? (
              <>
                <AppText variant="label" tone="muted">{t('sourceFilter')}</AppText>
                <Segmented
                  testID="source-filter"
                  value={model.sourceFilter}
                  onChange={(value) => model.setSourceFilter(value as typeof model.sourceFilter)}
                  options={(['all', 'system', 'downloaded'] as const).map((value) => ({ value, label: t(`source.${value}`) }))}
                />
                <AppText variant="label" tone="muted">{t('ruleFilter')}</AppText>
                <Segmented
                  testID="rule-filter"
                  value={model.ruleFilter}
                  onChange={(value) => model.setRuleFilter(value as typeof model.ruleFilter)}
                  options={(['all', 'blocked', 'limited', 'unmanaged'] as const).map((value) => ({ value, label: t(`rule.${value}`) }))}
                />
              </>
            ) : null}
            {model.apps.map((app) => (
              <AppRow
                key={app.appIdentifier}
                app={app}
                today={model.today}
                warningPercent={model.warningPercent}
                onOpen={() => model.open({ appIdentifier: app.appIdentifier, name: app.displayName, rule: app.rule })}
                onToggle={() => void model.toggleBlock(app.appIdentifier, app.rule)}
              />
            ))}
          </Section>
        </>
      ) : null}
      <Sheet visible={!!target} title={target?.name ?? ''} onClose={model.close}>
        {target ? (
          <RuleEditor
            key={target.appIdentifier}
            rule={target.rule}
            busy={model.busy}
            failure={model.failure}
            onSave={(draft) => void model.save(draft)}
            onClear={() => void model.clear()}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}
