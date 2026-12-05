import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';
import { formatDate } from '../../../shared/domain/dates';
import type { Tone } from '../../../shared/theme/tokens';
import { Bars } from '../../../shared/ui/charts';
import { AppText, Segmented } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Card, ListItem, Screen, Section } from '../../../shared/ui/layout';
import { series, useStatistics } from '../logic/useStatistics';

export function StatisticsScreen() {
  const { t, i18n } = useTranslation('statistics');
  const model = useStatistics();
  const charts: [string, 'score' | 'tasksDone' | 'focusMinutes' | 'screenMinutes', Tone, string][] = model.report
    ? [
        [t('score'), 'score', 'primary', String(model.report.totals.averageScore ?? '–')],
        [t('tasks'), 'tasksDone', 'teal', t('ratio', { done: model.report.totals.tasksDone, total: model.report.totals.tasksTotal })],
        [t('focus'), 'focusMinutes', 'sun', String(model.report.totals.focusMinutes)],
        [t('screen'), 'screenMinutes', 'coral', String(model.report.totals.screenMinutes)],
      ]
    : [];
  return (
    <Screen testID="statistics-screen" title={t('title')} back>
      <Segmented testID="range" value={model.range} onChange={model.setRange} options={[{ value: 'week', label: t('week') }, { value: 'month', label: t('month') }]} />
      {model.failed ? <Notice message={t('needOnline')} testID="statistics-offline" /> : null}
      {model.loading ? <ActivityIndicator /> : null}
      {charts.map(([label, key, tone, total]) => (
        <Card key={key}>
          <AppText variant="label" tone="muted">
            {key === 'score' ? t('average') : label}
          </AppText>
          <AppText variant="numeral">{total}</AppText>
          <Bars
            tone={tone}
            height={90}
            data={series(model.report!.days, key).map((p) => ({ key: p.date, label: formatDate(p.date, i18n.language, { weekday: 'narrow' }), value: p.value }))}
          />
        </Card>
      ))}
      <Section title={t('habits')}>
        {model.habits.length === 0 ? <AppText tone="muted">{t('noHabits')}</AppText> : null}
        {model.habits.map((h) => (
          <ListItem key={h.id} title={h.title} subtitle={t('streak', { count: h.currentStreak, best: h.bestStreak })} />
        ))}
      </Section>
    </Screen>
  );
}
