import { router } from 'expo-router';
import { Repeat } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../shared/domain/dates';
import type { Occurrence } from '../../shared/domain/recurrence';
import { useTheme } from '../../shared/theme/useTheme';
import { AppText, Button } from '../../shared/ui/controls';
import { CheckCircle, Progress } from '../../shared/ui/feedback';
import { ListItem, Section } from '../../shared/ui/layout';
import type { ChildHome } from './logic/useChildHome';

export function Schedule({ model }: { model: ChildHome }) {
  const { t, i18n } = useTranslation('childHome');
  const { colors } = useTheme();
  const join = (parts: (string | null)[]) => parts.filter(Boolean).join(' · ') || undefined;
  const row = (task: Occurrence, time: string | null) => (
    <ListItem
      key={`${task.id}:${task.occurrenceDate}`}
      testID={`child-task-${task.title}`}
      title={task.title}
      subtitle={join([
        task.occurrenceDate === model.today
          ? time
          : formatDate(task.occurrenceDate, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' }),
        task.assignedMemberId ? t('fromParent') : null,
      ])}
      leading={
        <CheckCircle testID={`child-check-${task.title}`} label={task.title} checked={task.completed} onPress={() => model.toggle(task)} />
      }
      onPress={() => router.push({ pathname: '/tasks', params: { edit: task.id } })}
    />
  );
  const { work, overdue, schedule } = model;
  return (
    <>
      <Section title={t('today')} action={<Button kind="plain" label={t('allTasks')} onPress={() => router.push('/tasks')} />}>
        {work.count ? (
          <>
            <AppText tone="muted" testID="child-progress">
              {t('progress', { done: work.done, count: work.count })}
            </AppText>
            <Progress value={work.done / work.count} tone="teal" />
          </>
        ) : null}
        {schedule.length === 0 ? <AppText tone="muted">{t('nothingToday')}</AppText> : null}
        {schedule.map((entry) =>
          entry.kind === 'task' ? (
            row(entry.task, entry.time)
          ) : (
            <ListItem
              key={entry.key}
              title={entry.title}
              subtitle={join([entry.time, t('routine')])}
              leading={<Repeat size={22} color={colors.muted} />}
              onPress={() => router.push('/routine')}
            />
          ),
        )}
      </Section>
      {overdue.length ? <Section title={t('overdue')}>{overdue.map((task) => row(task, null))}</Section> : null}
      {work.coming.length ? <Section title={t('coming')}>{work.coming.map((task) => row(task, task.dueTime))}</Section> : null}
    </>
  );
}
