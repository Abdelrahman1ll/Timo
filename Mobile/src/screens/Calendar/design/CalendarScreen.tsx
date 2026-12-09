import { router } from 'expo-router';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { formatDate } from '../../../shared/domain/dates';
import { AppText, Button, IconButton } from '../../../shared/ui/controls';
import { Empty } from '../../../shared/ui/feedback';
import { Card, Row, Screen, Section } from '../../../shared/ui/layout';
import { TaskSelectionToolbar } from '../../Tasks/TaskSelectionToolbar';
import { TaskRow } from '../../Tasks/TaskRow';
import { useCalendar } from '../logic/useCalendar';
import { MonthGrid } from '../MonthGrid';

export function CalendarScreen() {
  const { t, i18n } = useTranslation('calendar');
  const model = useCalendar();
  const rtl = i18n.dir() === 'rtl';
  const add = () => router.navigate({ pathname: '/tasks', params: { create: '1', date: model.selected } });
  return (
    <Screen testID="calendar-screen" title={t('title')} back>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <IconButton testID="month-previous" icon={rtl ? ChevronRight : ChevronLeft} label={t('previous')} onPress={() => model.shift(-1)} />
          <AppText variant="title">{formatDate(`${model.month}-01`, i18n.language, { month: 'long', year: 'numeric' })}</AppText>
          <IconButton testID="month-next" icon={rtl ? ChevronLeft : ChevronRight} label={t('next')} onPress={() => model.shift(1)} />
        </Row>
        <MonthGrid days={model.days} selected={model.selected} today={model.today} onSelect={model.select} />
      </Card>
      <Section title={formatDate(model.selected, i18n.language, { weekday: 'long', day: 'numeric', month: 'short' })}>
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
        {model.items.length ? (
          <View>
            {model.items.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onToggle={() => model.toggle(task)}
                onPress={() => router.navigate({ pathname: '/tasks', params: { edit: task.id } })}
                selected={model.selectedIds.has(task.id)}
                onLongPress={model.canSelectTasks ? () => model.toggleSelection(task.id) : undefined}
              />
            ))}
            <Button kind="plain" label={t('add')} onPress={add} />
          </View>
        ) : (
          <Empty icon={CalendarDays} message={t('empty')} actionLabel={t('add')} onAction={add} />
        )}
      </Section>
    </Screen>
  );
}
