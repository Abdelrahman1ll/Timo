import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatDate, weekdayOf } from '../../shared/domain/dates';
import { radius } from '../../shared/theme/tokens';
import { useTheme } from '../../shared/theme/useTheme';
import { AppText } from '../../shared/ui/controls';

export function MonthGrid({
  days,
  selected,
  today,
  onSelect,
}: {
  days: { date: string; inMonth: boolean; count: number }[];
  selected: string;
  today: string;
  onSelect: (date: string) => void;
}) {
  const { t, i18n } = useTranslation('calendar');
  const { colors } = useTheme();
  return (
    <View style={styles.grid}>
      {days.slice(0, 7).map((d) => (
        <AppText key={`h${d.date}`} variant="caption" tone="muted" style={styles.heading} numberOfLines={1}>
          {t(`common:weekday.${weekdayOf(d.date)}`)}
        </AppText>
      ))}
      {days.map((d) => {
        const active = d.date === selected;
        return (
          <Pressable
            key={d.date}
            testID={`day-${d.date}`}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${formatDate(d.date, i18n.language, { day: 'numeric', month: 'long' })}, ${t('count', { count: d.count })}`}
            onPress={() => onSelect(d.date)}
            style={styles.cell}
          >
            <View style={[styles.number, active && { backgroundColor: colors.primary }, !active && d.date === today && { borderWidth: 2, borderColor: colors.primary }]}>
              <AppText variant="label" color={active ? colors.onPrimary : d.inMonth ? colors.ink : colors.muted}>
                {Number(d.date.slice(8))}
              </AppText>
            </View>
            <View style={styles.dots}>
              {Array.from({ length: Math.min(3, d.count) }, (_, i) => (
                <View key={i} style={[styles.dot, { backgroundColor: colors.sun }]} />
              ))}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  heading: { width: `${100 / 7}%`, textAlign: 'center', paddingBottom: 4 },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 4, minHeight: 52 },
  number: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 2, height: 6, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
