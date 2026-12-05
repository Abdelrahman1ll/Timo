import { BellRing, ListChecks } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AppText, Button } from '../../../shared/ui/controls';
import { Empty, Notice, Sheet } from '../../../shared/ui/feedback';
import { Screen, Section } from '../../../shared/ui/layout';
import { AlarmForm } from '../AlarmForm';
import { AlarmRow } from '../AlarmRow';
import { AssignedTaskRow } from '../AssignedTaskRow';
import { useChildTasks } from '../logic/useChildTasks';
import { ProgressCard } from '../ProgressCard';
import { TaskForm } from '../TaskForm';

export function ChildTasksScreen() {
  const { t } = useTranslation('childTasks');
  const model = useChildTasks();
  const { data, editing, alarm } = model;
  return (
    <Screen testID="child-tasks-screen" back title={data?.childName ?? t('title')} subtitle={data ? t('title') : undefined}>
      {model.offline ? <Notice testID="tasks-offline" message={t('offline')} /> : null}
      {model.failure && !editing && !alarm ? <Notice testID="tasks-failure" tone="coral" message={model.failure} /> : null}
      {data ? (
        <>
          <ProgressCard summary={data.summary} />
          <Section title={t('tasks')}>
            <Button testID="assign-task" label={t('addTask')} onPress={model.addTask} />
            <View>
              {data.tasks.map((task) => (
                <AssignedTaskRow key={task.id} task={task} onPress={() => model.editTask(task)} onRemind={() => model.addAlarm(task)} />
              ))}
            </View>
            {data.tasks.length ? null : <Empty icon={ListChecks} message={t('noTasks')} />}
          </Section>
          <Section title={t('alarms')}>
            <Button testID="ring-alarm" kind="secondary" label={t('addAlarm')} onPress={() => model.addAlarm()} />
            <AppText variant="caption" tone="muted">
              {t('delivery')}
            </AppText>
            {model.alarms.map((item) => (
              <AlarmRow key={item.id} alarm={item} onResend={() => void model.resend(item.id)} onRemove={() => void model.removeAlarm(item.id)} />
            ))}
            {model.alarms.length ? null : <Empty icon={BellRing} message={t('noAlarms')} />}
          </Section>
        </>
      ) : null}
      <Sheet visible={!!editing} title={editing?.isNew ? t('addTask') : t('editTask')} onClose={model.close}>
        {editing ? (
          <TaskForm
            key={editing.task.id}
            initial={editing.task}
            isNew={editing.isNew}
            busy={model.busy}
            failure={model.failure}
            onSave={(task) => void model.saveTask(task)}
            onDelete={(id) => void model.removeTask(id)}
          />
        ) : null}
      </Sheet>
      <Sheet visible={!!alarm} title={t('addAlarm')} onClose={model.close}>
        {alarm && data ? <AlarmForm initial={alarm} tasks={data.tasks} busy={model.busy} failure={model.failure} onSend={(draft) => void model.sendAlarm(draft)} /> : null}
      </Sheet>
    </Screen>
  );
}
