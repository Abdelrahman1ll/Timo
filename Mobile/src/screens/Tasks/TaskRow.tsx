import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { formatDate } from '../../shared/domain/dates';
import type { Occurrence } from '../../shared/domain/recurrence';
import { useTheme } from '../../shared/theme/useTheme';
import { CheckCircle } from '../../shared/ui/feedback';
import { ListItem } from '../../shared/ui/layout';

export function TaskRow({ task, showDate, onToggle, onPress }: { task: Occurrence; showDate?: boolean; onToggle: () => void; onPress: () => void }) {
  const { t, i18n } = useTranslation('tasks');
  const { colors } = useTheme();
  const flag = { LOW: colors.line, MEDIUM: colors.primary, HIGH: colors.sun, URGENT: colors.coral }[task.priority];
  const when = [
    showDate && task.date ? formatDate(task.occurrenceDate, i18n.language, { day: 'numeric', month: 'short' }) : null,
    task.startTime && task.dueTime ? `${task.startTime}–${task.dueTime}` : (task.startTime ?? task.dueTime),
    task.recurrence !== 'NONE' ? t(`repeats.${task.recurrence}`) : null,
    task.category?.name,
    task.assignedMemberId ? t('fromParent') : null,
  ].filter(Boolean);
  return (
    <ListItem
      testID={`task-${task.title}`}
      title={task.title}
      subtitle={when.join(i18n.language === 'ar' ? '، ' : ', ') || undefined}
      leading={<CheckCircle testID={`check-${task.title}`} label={task.title} checked={task.completed} onPress={onToggle} />}
      trailing={<View accessibilityLabel={t(`priorities.${task.priority}`)} style={{ width: 6, height: 28, borderRadius: 3, backgroundColor: flag }} />}
      onPress={onPress}
    />
  );
}
