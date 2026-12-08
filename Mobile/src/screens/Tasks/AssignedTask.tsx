import { useTranslation } from 'react-i18next';
import { addDays, diffDays, formatDate } from '../../shared/domain/dates';
import type { Occurrence } from '../../shared/domain/recurrence';
import { AppText, Button } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';

/** A parent's task as the child sees it: everything to read, nothing to change but done. */
export function AssignedTask({ task, onToggle }: { task: Occurrence; onToggle: () => void }) {
  const { t, i18n } = useTranslation('tasks');
  const dueDate = task.date && task.dueDate
    ? addDays(task.occurrenceDate, diffDays(task.date, task.dueDate))
    : task.dueDate ?? task.date;
  const due = [dueDate ? formatDate(dueDate, i18n.language, { weekday: 'long', day: 'numeric', month: 'short' }) : null, task.dueTime]
    .filter(Boolean)
    .join(' ');
  return (
    <>
      <Notice testID="assigned-notice" message={t('assignedHint')} />
      <AppText variant="title">{task.title}</AppText>
      {task.description ? <AppText testID="assigned-description">{task.description}</AppText> : null}
      {due ? <AppText tone="muted">{`${t('due')}: ${due}`}</AppText> : null}
      <AppText tone="muted">{`${t('priority')}: ${t(`priorities.${task.priority}`)}`}</AppText>
      {task.recurrence !== 'NONE' ? <AppText tone="muted">{`${t('repeat')}: ${t(`repeats.${task.recurrence}`)}`}</AppText> : null}
      <Button testID="assigned-toggle" label={task.completed ? t('markOpen') : t('markDone')} onPress={onToggle} />
    </>
  );
}
