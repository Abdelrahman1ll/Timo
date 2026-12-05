import { Flame, Plus, Undo2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { space } from '../../shared/theme/tokens';
import { useTheme } from '../../shared/theme/useTheme';
import { AppText, Button, IconButton } from '../../shared/ui/controls';
import { Progress } from '../../shared/ui/feedback';
import { Card, Row } from '../../shared/ui/layout';
import type { useHabits } from './logic/useHabits';

export function HabitCard({
  entry,
  onLog,
  onEdit,
}: {
  entry: ReturnType<typeof useHabits>['habits'][number];
  onLog: (by: 1 | -1) => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation('habits');
  const { colors } = useTheme();
  const { habit, progress, today, history } = entry;
  const weekly = habit.frequency === 'WEEKLY';
  return (
    <Card>
      <Pressable accessibilityRole="button" onPress={onEdit} testID={`habit-${habit.title}`}>
        <Row style={{ justifyContent: 'space-between' }}>
          <AppText variant="title" style={{ flex: 1 }}>
            {habit.title}
          </AppText>
          <Flame size={18} color={progress.currentStreak ? colors.sun : colors.muted} />
          <AppText variant="label">{t('streak', { count: progress.currentStreak })}</AppText>
        </Row>
        <AppText variant="caption" tone="muted">
          {t(weekly ? 'progressWeek' : 'progressDay', { count: progress.count, target: progress.target })}. {t('best', { count: progress.bestStreak })}
        </AppText>
      </Pressable>
      <Progress value={progress.count / progress.target} tone={progress.done ? 'teal' : 'primary'} />
      <View accessible accessibilityLabel={t('history')} style={styles.history}>
        {history.map((d) => (
          <View key={d.date} style={[styles.cell, { backgroundColor: d.ratio ? habit.color : colors.raised, opacity: d.ratio ? 0.35 + d.ratio * 0.65 : 1 }]} />
        ))}
      </View>
      {progress.scheduledToday ? (
        <Row>
          <View style={{ flex: 1 }}>
            <Button testID={`log-${habit.title}`} icon={Plus} kind={progress.done ? 'secondary' : 'primary'} label={t('log', { name: habit.title })} onPress={() => onLog(1)} />
          </View>
          {today > 0 ? <IconButton icon={Undo2} label={t('undo')} onPress={() => onLog(-1)} testID={`undo-${habit.title}`} /> : null}
        </Row>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  history: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  // Seven to a row, so a column is a weekday.
  cell: { width: '11.5%', height: 10, borderRadius: 3 },
});
