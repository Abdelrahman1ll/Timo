import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';
import { formatDate } from '../../../shared/domain/dates';
import { space, type Tone } from '../../../shared/theme/tokens';
import { useTheme } from '../../../shared/theme/useTheme';
import { Bars } from '../../../shared/ui/charts';
import { AppText, Field, PickerField, Segmented } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Card, ListItem, Row, Screen, Section } from '../../../shared/ui/layout';
import { series, useStatistics, type CompareMode, type Range } from '../logic/useStatistics';

const MAX_BARS = 14;

function sample<T>(items: T[]): T[] {
  if (items.length <= MAX_BARS) return items;
  const step = Math.ceil(items.length / MAX_BARS);
  return items.filter((_, i) => i % step === 0 || i === items.length - 1);
}

export function StatisticsScreen() {
  const { t, i18n } = useTranslation('statistics');
  const { colors } = useTheme();
  const model = useStatistics();
  const periodLabel = t(model.compareMode);

  const deltaText = (current: number | null, prev: number | null | undefined, lowerIsBetter = false) => {
    if (current === null || prev === null || prev === undefined) return null;
    const diff = Math.round(current - prev);
    if (diff === 0) return { text: t('deltaSame', { period: periodLabel }), tone: 'muted' as Tone };
    const good = lowerIsBetter ? diff < 0 : diff > 0;
    return {
      text: diff > 0 ? t('deltaUp', { diff, period: periodLabel }) : t('deltaDown', { diff: Math.abs(diff), period: periodLabel }),
      tone: (good ? 'teal' : 'coral') as Tone,
    };
  };

  const cur = model.report?.totals;
  const prev = model.compareReport?.totals;
  const charts: [string, 'score' | 'tasksDone' | 'focusMinutes' | 'screenMinutes', Tone, string, ReturnType<typeof deltaText>][] = cur
    ? [
        [t('score'), 'score', 'primary', String(cur.averageScore ?? '–'), deltaText(cur.averageScore, prev?.averageScore)],
        [t('tasks'), 'tasksDone', 'teal', t('ratio', { done: cur.tasksDone, total: cur.tasksTotal }), deltaText(cur.tasksDone, prev?.tasksDone)],
        [t('focus'), 'focusMinutes', 'sun', String(cur.focusMinutes), deltaText(cur.focusMinutes, prev?.focusMinutes)],
        [t('screen'), 'screenMinutes', 'coral', String(cur.screenMinutes), deltaText(cur.screenMinutes, prev?.screenMinutes, true)],
      ]
    : [];

  return (
    <Screen testID="statistics-screen" title={t('title')} back>
      <Segmented<Range>
        testID="range"
        value={model.range}
        onChange={model.setRange}
        options={(['week', 'month', 'year', 'custom'] as const).map((value) => ({ value, label: t(value) }))}
      />
      {model.range === 'custom' ? (
        <Row style={{ gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <PickerField label={t('from')} mode="date" value={model.customFrom} onChange={(v) => v && model.setCustomFrom(v)} testID="stats-from" />
          </View>
          <View style={{ flex: 1 }}>
            <PickerField label={t('to')} mode="date" value={model.customTo} onChange={(v) => v && model.setCustomTo(v)} testID="stats-to" />
          </View>
        </Row>
      ) : null}
      <Field label={t('compareTitle')}>
        <Segmented<CompareMode>
          testID="compare"
          value={model.compareMode}
          onChange={model.setCompareMode}
          options={(['previous', 'lastYear'] as const).map((value) => ({ value, label: t(value) }))}
        />
      </Field>
      {model.failed ? <Notice message={t('needOnline')} testID="statistics-offline" /> : null}
      {model.loading ? <ActivityIndicator color={colors.primary} /> : null}
      {charts.map(([label, key, tone, total, delta]) => (
        <Card key={key}>
          <AppText variant="label" tone="muted">
            {key === 'score' ? t('average') : label}
          </AppText>
          <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
            <AppText variant="numeral">{total}</AppText>
            {delta ? (
              <AppText variant="caption" tone={delta.tone}>
                {delta.text}
              </AppText>
            ) : null}
          </Row>
          <Bars
            tone={tone}
            height={90}
            data={sample(series(model.report!.days, key)).map((p) => ({
              key: p.date,
              label: formatDate(p.date, i18n.language, model.report!.days.length > 14 ? { day: 'numeric', month: 'numeric' } : { weekday: 'narrow' }),
              value: p.value,
            }))}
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
