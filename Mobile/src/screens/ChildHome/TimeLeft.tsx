import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { splitMinutes } from '../../shared/domain/dates';
import { AppText, Button } from '../../shared/ui/controls';
import { Notice, Progress } from '../../shared/ui/feedback';
import { Card } from '../../shared/ui/layout';
import { ParentRules } from '../ScreenTime/ParentRules';
import type { ChildHome } from './logic/useChildHome';

export function TimeLeft({ model }: { model: ChildHome }) {
  const { t } = useTranslation('childHome');
  const time = (m: number) => (m >= 60 ? t('common:duration', splitMinutes(m)) : t('common:minutesShort', { count: m }));
  const open = () => router.push('/screen-time');
  const { phoneTime } = model;
  return (
    <>
      {model.phoneBlocked ? <Notice testID="child-phone-blocked" tone="coral" message={t('phoneBlocked')} /> : null}
      {model.enforcement === 'permissions' ? (
        <Notice testID="child-permissions" message={t('needsPermissions')} actionLabel={t('fix')} onAction={open} />
      ) : null}
      {model.enforcement === 'unsupported' ? <Notice testID="child-unsupported" message={t('cannotApply')} /> : null}
      {phoneTime ? (
        <Card testID="child-time-left">
          <AppText variant="label" tone="muted">
            {t('timeLeft')}
          </AppText>
          <AppText variant="numeral">{time(phoneTime.remaining)}</AppText>
          <Progress
            value={phoneTime.allowance ? phoneTime.used / phoneTime.allowance : 1}
            tone={phoneTime.remaining ? 'primary' : 'coral'}
          />
          <AppText variant="caption" tone="muted">
            {t('timeUsed', { used: time(phoneTime.used), total: time(phoneTime.allowance) })}
          </AppText>
        </Card>
      ) : null}
      <ParentRules
        rules={model.rules}
        usageMs={model.usageByPackage}
        phoneMs={model.phoneMs}
        measured={model.measured}
        today={model.today}
      />
      {model.rules.length === 0 && model.connection?.status === 'CONNECTED' ? (
        <AppText tone="muted">{t('noRules')}</AppText>
      ) : null}
      <Button kind="plain" testID="child-screen-time" label={t('screenTime')} onPress={open} />
    </>
  );
}
