import { router } from 'expo-router';
import { CalendarDays, ChevronLeft, ChevronRight, ListChecks, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Priority } from '../../../shared/api/types';
import { formatDate } from '../../../shared/domain/dates';
import type { Occurrence } from '../../../shared/domain/recurrence';
import { space } from '../../../shared/theme/tokens';
import { AppText, Chip, IconButton, Segmented } from '../../../shared/ui/controls';
import { Empty, Sheet } from '../../../shared/ui/feedback';
import { Row, Screen, Section } from '../../../shared/ui/layout';
import { AssignedTask } from '../AssignedTask';
import { useTasks } from '../logic/useTasks';
import { TaskEditor } from '../TaskEditor';
import { TaskRow } from '../TaskRow';
import { TaskSelectionToolbar } from '../TaskSelectionToolbar';

export function TasksScreen() {
  const { t, i18n } = useTranslation('tasks');
  const model = useTasks();
  const rtl = i18n.dir() === 'rtl';
  const rows = (items: Occurrence[], showDate?: boolean) =>
    items.map((task) => (
      <TaskRow
        key={`${task.id}:${task.occurrenceDate}`}
        task={task}
        showDate={showDate}
        afterTitle={task.afterTaskId && !task.completed ? model.titleOf(task.afterTaskId) : undefined}
        onToggle={() => model.toggle(task)}
        onPress={() => model.edit(task.id)}
        selected={model.selectedIds.has(task.id)}
        onLongPress={model.canSelectTasks ? () => model.toggleSelection(task.id) : undefined}
      />
    ));

  return (
    <Screen
      testID="tasks-screen"
      title={t('title')}
      action={
        <Row>
          <IconButton testID="tasks-calendar" icon={CalendarDays} label={t('calendar')} onPress={() => router.push('/calendar')} />
          <IconButton testID="tasks-add" icon={Plus} tone="primary" label={t('add')} onPress={model.create} />
        </Row>
      }
    >
      <Segmented testID="tasks-mode" value={model.mode} onChange={model.setMode} options={[{ value: 'list', label: t('list') }, { value: 'agenda', label: t('agenda') }]} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
        <Chip label={t('filterAll')} selected={!model.priority} onPress={() => model.setPriority(null)} />
        {(['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as Priority[]).map((p) => (
          <Chip key={p} testID={`filter-${p}`} label={t(`priorities.${p}`)} selected={model.priority === p} onPress={() => model.setPriority(p)} />
        ))}
      </View>
      {model.canSelectTasks && model.selectedIds.size > 0 ? (
        <TaskSelectionToolbar
          count={model.selectedIds.size}
          allSelected={model.allSelected}
          busy={model.busy}
          failure={model.failure}
          onToggleAll={model.toggleAll}
          onCancel={model.clearSelection}
          onDelete={model.deleteSelected}
        />
      ) : null}

      {model.mode === 'list' ? (
        <>
          <Segmented testID="tasks-status" value={model.status} onChange={model.setStatus} options={[{ value: 'open', label: t('open') }, { value: 'completed', label: t('completed') }]} />
          <View>
            {model.list.length ? rows(model.list, true) : <Empty icon={ListChecks} message={t('empty')} actionLabel={t('add')} onAction={model.create} />}
          </View>
        </>
      ) : (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <IconButton testID="agenda-previous" icon={rtl ? ChevronRight : ChevronLeft} label={t('previous')} onPress={() => model.shiftDay(-1)} />
            <AppText variant="title">{formatDate(model.day, i18n.language, { weekday: 'long', day: 'numeric', month: 'short' })}</AppText>
            <IconButton testID="agenda-next" icon={rtl ? ChevronLeft : ChevronRight} label={t('next')} onPress={() => model.shiftDay(1)} />
          </Row>
          {model.overdue.length ? <Section title={t('overdue')}><View>{rows(model.overdue, true)}</View></Section> : null}
          <View>{model.agenda.length ? rows(model.agenda) : <Empty icon={CalendarDays} message={t('freeDay')} actionLabel={t('add')} onAction={model.create} />}</View>
          {model.unscheduled.length ? <Section title={t('unscheduled')}><View>{rows(model.unscheduled)}</View></Section> : null}
          {model.waiting.length ? <Section title={t('waiting')}><View>{rows(model.waiting)}</View></Section> : null}
        </>
      )}

      <Sheet visible={!!model.editing} title={model.assigned ? t('fromParent') : model.editing?.isNew ? t('newTask') : t('editTask')} onClose={model.close} closeDisabled={model.busy}>
        {model.assigned ? (
          <AssignedTask task={model.assigned} onToggle={() => model.toggle(model.assigned!)} />
        ) : model.editing ? (
          <TaskEditor
            key={model.editing.task.id}
            initial={model.editing.task}
            isNew={model.editing.isNew}
            categories={model.categories}
            waitable={model.waitable(model.editing.task.id)}
            onSave={model.save}
            onDelete={model.remove}
            onPostpone={model.postpone}
            onCreateCategory={model.createCategory}
            busy={model.busy}
            failure={model.failure}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}
