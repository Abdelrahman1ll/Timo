import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { addDays, diffDays, formatDate } from '../../shared/domain/dates';
import type { Occurrence } from '../../shared/domain/recurrence';
import { useTheme } from '../../shared/theme/useTheme';
import { CheckCircle } from '../../shared/ui/feedback';
import { ListItem } from '../../shared/ui/layout';

export function TaskRow({ task, showDate, onToggle, onPress, selected = false, onLongPress, afterTitle }: { afterTitle?: string; task: Occurrence; showDate?: boolean; onToggle: () => void; onPress: () => void; selected?: boolean; onLongPress?: () => void }) {
  const { t, i18n } = useTranslation('tasks');
  const { colors } = useTheme();
  const flag = { LOW: colors.line, MEDIUM: colors.primary, HIGH: colors.sun, URGENT: colors.coral }[task.priority];
  const startDate = task.date ?? task.dueDate;
  const dueDate = task.date && task.dueDate
    ? addDays(task.occurrenceDate, diffDays(task.date, task.dueDate))
    : task.dueDate ?? task.occurrenceDate;
  const startDateText = showDate && startDate ? formatDate(task.occurrenceDate, i18n.language, { day: 'numeric', month: 'short' }) : null;
  const dueDateText = showDate && dueDate && dueDate !== task.occurrenceDate
    ? formatDate(dueDate, i18n.language, { day: 'numeric', month: 'short' })
    : null;
  const schedule = dueDateText
    ? [
        startDateText ? `${startDateText}${task.startTime ? ` ${task.startTime}` : ''}` : task.startTime,
        `${dueDateText}${task.dueTime ? ` ${task.dueTime}` : ''}`,
      ]
        .filter(Boolean)
        .join(' → ')
    : task.startTime && task.dueTime
      ? `${task.startTime}–${task.dueTime}`
      : task.startTime ?? task.dueTime;
  const when = [
    dueDateText ? null : startDateText,
    schedule,
    task.recurrence !== 'NONE' ? t(`repeats.${task.recurrence}`) : null,
    task.category?.name,
    afterTitle ? t('afterTask', { title: afterTitle }) : null,
    task.assignedMemberId ? t('fromParent') : null,
  ].filter(Boolean);
  return (
    <ListItem
      testID={`task-${task.title}`}
      title={task.title}
      subtitle={when.join(i18n.language === 'ar' ? '، ' : ', ') || undefined}
      leading={<CheckCircle testID={`check-${task.title}`} label={task.title} checked={task.completed} onPress={onToggle} stopPropagation />}
      trailing={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View accessibilityLabel={t(`priorities.${task.priority}`)} style={{ width: 6, height: 28, borderRadius: 3, backgroundColor: flag }} />
        </View>
      }
      onPress={onPress}
      onLongPress={onLongPress}
      selected={selected}
      backgroundColor={selected ? `${colors.primary}12` : undefined}
    />
  );
}
