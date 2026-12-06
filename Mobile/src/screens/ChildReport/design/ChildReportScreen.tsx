import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';
import { formatDate } from '../../../shared/domain/dates';
import { useTheme } from '../../../shared/theme/useTheme';
import { Bars } from '../../../shared/ui/charts';
import { AppText, IconButton, Segmented } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Card, ListItem, Row, Screen, Section } from '../../../shared/ui/layout';
import { AppHistory } from '../AppHistory';
import { useDuration } from '../logic/period';
import { useChildReport } from '../logic/useChildReport';
import { TotalsCard } from '../TotalsCard';
import { ViolationList } from '../ViolationList';

export function ChildReportScreen() {
  const { t, i18n } = useTranslation('childReport');
  const { colors } = useTheme();
  const duration = useDuration();
  const model = useChildReport();
  const { data, range } = model;
  const rtl = i18n.dir() === 'rtl';
  const date = (value: string) => formatDate(value, i18n.language, { day: 'numeric', month: 'short' });
  const label = range.from === range.to ? date(range.to) : `${date(range.from)} – ${date(range.to)}`;
  return (
    <Screen testID="child-report-screen" back title={data?.childName ?? t('title')} subtitle={data ? t('title') : undefined}>
      <Segmented testID="period" value={model.period} onChange={model.setPeriod} options={[{ value: 'day', label: t('day') }, { value: 'week', label: t('week') }, { value: 'month', label: t('month') }]} />
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ opacity: model.canGoBack ? 1 : 0 }}>
          <IconButton testID="report-previous" icon={rtl ? ChevronRight : ChevronLeft} label={t('previous')} onPress={() => model.canGoBack && model.previous()} />
        </View>
        <AppText variant="heading" testID="report-range">
          {label}
        </AppText>
        <View style={{ opacity: model.canGoForward ? 1 : 0 }}>
          <IconButton testID="report-next" icon={rtl ? ChevronLeft : ChevronRight} label={t('next')} onPress={model.next} />
        </View>
      </Row>
      {model.offline ? <Notice testID="report-offline" message={t('offline')} /> : null}
      {model.loading ? <ActivityIndicator color={colors.primary} /> : null}
      {data ? (
        <>
          {data.connectedSince > data.from ? <Notice message={t('since', { date: date(data.connectedSince) })} /> : null}
          <TotalsCard totals={data.totals} />
          {data.days.length > 1 ? (
            <Card>
              <AppText variant="label" tone="muted">
                {t('daily')}
              </AppText>
              <Bars
                tone="coral"
                height={90}
                data={data.days.map((d) => ({ key: d.date, label: formatDate(d.date, i18n.language, { weekday: 'narrow' }), value: Math.round((d.screenSec ?? 0) / 60) }))}
              />
              <AppText variant="caption" tone="muted">
                {t('missing')}
              </AppText>
            </Card>
          ) : null}
          <AppText variant="caption" tone="muted">
            {t('included')}
          </AppText>
          {data.restrictions.length ? (
            <Section title={t('left')}>
              {data.restrictions.map((rule) => (
                <ListItem
                  key={rule.appIdentifier}
                  title={rule.appIdentifier === '*' ? t('phone') : rule.appName}
                  subtitle={rule.blocked ? t('blocked') : t('remaining', { time: duration(rule.remainingMinutes * 60), total: duration(rule.allowanceMinutes * 60) })}
                />
              ))}
            </Section>
          ) : null}
          <Section title={t('apps')}>
            <Segmented testID="app-order" value={model.order} onChange={model.setOrder} options={[{ value: 'time', label: t('byTime') }, { value: 'opens', label: t('byOpens') }]} />
            <AppHistory apps={model.apps} days={data.days.map((d) => d.date)} selected={model.selected} onToggle={model.toggle} />
          </Section>
          <Section title={t('violations')}>
            <ViolationList violations={data.violations} />
          </Section>
        </>
      ) : null}
    </Screen>
  );
}
