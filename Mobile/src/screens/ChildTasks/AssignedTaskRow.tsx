import { BellRing, CheckCircle2, Circle, CircleAlert } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { AssignedTask } from '../../shared/api/types';
import { formatDate } from '../../shared/domain/dates';
import { useTheme } from '../../shared/theme/useTheme';
import { IconButton } from '../../shared/ui/controls';
import { ListItem } from '../../shared/ui/layout';

export function AssignedTaskRow({ task, onPress, onRemind }: { task: AssignedTask; onPress: () => void; onRemind: () => void }) {
  const { t, i18n } = useTranslation('childTasks');
  const { colors } = useTheme();
  const Icon = task.status === 'completed' ? CheckCircle2 : task.status === 'overdue' ? CircleAlert : Circle;
  const color = task.status === 'completed' ? colors.teal : task.status === 'overdue' ? colors.coral : colors.muted;
  const dueDate = task.dueDate ?? task.date;
  const due = [dueDate ? formatDate(dueDate, i18n.language, { day: 'numeric', month: 'short' }) : null, task.dueTime].filter(Boolean).join(' ');
  return (
    <ListItem
      testID={`child-task-${task.title}`}
      title={task.title}
      subtitle={[t(task.status), due].filter(Boolean).join(' · ')}
      leading={<Icon size={22} color={color} />}
      trailing={<IconButton testID={`remind-${task.title}`} icon={BellRing} label={t('remind', { title: task.title })} onPress={onRemind} />}
      onPress={onPress}
    />
  );
}
