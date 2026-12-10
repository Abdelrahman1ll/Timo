import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { splitMinutes } from '../../shared/domain/dates';
import { space } from '../../shared/theme/tokens';
import { AppText } from '../../shared/ui/controls';
import { Progress } from '../../shared/ui/feedback';
import { Row } from '../../shared/ui/layout';

/**
 * How long a child held the phone today, against the time the parent allowed:
 * a bar with the percentage, what is left, and red once it has run out.
 */
export function PhoneTimeCard({ usedSec, limitMinutes, testID }: {
  /** Null when the phone has sent nothing today. */
  usedSec: number | null;
  /** Null when no daily time is set; zero when the phone is blocked. */
  limitMinutes: number | null;
  testID?: string;
}) {
  const { t } = useTranslation('dashboard');
  const time = (m: number) => (m >= 60 ? t('common:duration', splitMinutes(m)) : t('common:minutesShort', { count: m }));
  const used = Math.floor((usedSec ?? 0) / 60);

  if (limitMinutes === null) {
    return (
      <View testID={testID} style={{ gap: space.xs }}>
        <AppText variant="label" tone="muted">{t('screen')}</AppText>
        <AppText variant="numeral">{usedSec === null ? t('noData') : time(used)}</AppText>
        <AppText variant="caption" tone="muted">{t('noLimit')}</AppText>
      </View>
    );
  }

  const ratio = limitMinutes ? Math.min(1, used / limitMinutes) : 1;
  const over = used >= limitMinutes;
  const tone = over ? 'coral' : ratio >= 0.8 ? 'sun' : 'teal';
  return (
    <View testID={testID} style={{ gap: space.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <AppText variant="label" tone="muted">{t('screen')}</AppText>
        <AppText variant="heading" tone={tone}>{t('percent', { percent: Math.round(ratio * 100) })}</AppText>
      </Row>
      <AppText variant="title">{t('usedOf', { used: time(used), total: time(limitMinutes) })}</AppText>
      <Progress value={ratio} tone={tone} />
      <AppText tone={over ? 'coral' : 'muted'}>{over ? t('timeUp') : t('remaining', { time: time(limitMinutes - used) })}</AppText>
    </View>
  );
}
