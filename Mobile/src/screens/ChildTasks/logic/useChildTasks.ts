import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../shared/api/api';
import { errorMessage } from '../../../shared/api/baseQuery';
import type { AssignedTask } from '../../../shared/api/types';
import { useNow } from '../../../shared/hooks/useNow';
import { confirmChange } from '../../../shared/notifications/scheduler';
import type { TaskInput } from '../../../shared/offline/ops';
import { newId } from '../../../shared/services/device';
import { emptyTask } from '../../Tasks/logic/taskForm';
import { emptyAlarm, fromAssigned, toAlarm, toAssigned, type AlarmDraft } from './draft';

export interface EditingTask {
  task: TaskInput;
  isNew: boolean;
}

export function useChildTasks() {
  const { t } = useTranslation('childTasks');
  const { id: childId = '' } = useLocalSearchParams<{ id?: string }>();
  // The child's progress and receipts change while the page stays open.
  const options = { skip: !childId, pollingInterval: 30_000 };
  const progress = api.useChildTasksQuery(childId, options);
  const alarms = api.useChildAlarmsQuery(childId, options);
  const [saveTask, saving] = api.useSaveChildTaskMutation();
  const [removeTask] = api.useRemoveChildTaskMutation();
  const [createAlarm, ringing] = api.useCreateAlarmMutation();
  const [resendAlarm] = api.useResendAlarmMutation();
  const [removeAlarm] = api.useRemoveAlarmMutation();
  const [editing, setEditing] = useState<EditingTask | null>(null);
  const [alarm, setAlarm] = useState<AlarmDraft | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const { today } = useNow();

  const attempt = async (action: () => Promise<unknown>) => {
    setFailure(null);
    try {
      await action();
      return true;
    } catch (error) {
      setFailure(errorMessage(error) ?? t('failed'));
      return false;
    }
  };

  const close = () => {
    setFailure(null);
    setEditing(null);
    setAlarm(null);
  };

  return {
    data: progress.data,
    alarms: alarms.data ?? [],
    offline: progress.isError || alarms.isError,
    failure,
    busy: saving.isLoading || ringing.isLoading,
    editing,
    alarm,
    close,
    addTask: () => {
      close();
      setEditing({ task: emptyTask(newId(), today), isNew: true });
    },
    editTask: (task: AssignedTask) => {
      close();
      setEditing({ task: fromAssigned(task), isNew: false });
    },
    addAlarm: (task?: { id: string; title: string }) => {
      close();
      setAlarm(emptyAlarm(today, task));
    },
    saveTask: async (task: TaskInput) => {
      const { date } = task;
      if (!date) return setFailure(t('errors.due'));
      const body = toAssigned({ ...task, date });
      const taskId = editing?.isNew ? undefined : task.id;
      if (!(await attempt(() => saveTask({ childId, taskId, task: body }).unwrap()))) return;
      setEditing(null);
      void confirmChange(t(taskId ? 'tasks:notice.saved' : 'tasks:notice.added'), body.title);
    },
    removeTask: async (taskId: string) => {
      const title = editing?.task.title ?? '';
      if (!(await attempt(() => removeTask({ childId, taskId }).unwrap()))) return;
      setEditing(null);
      void confirmChange(t('tasks:notice.removed'), title);
    },
    sendAlarm: async (draft: AlarmDraft) => {
      const result = toAlarm(draft);
      if ('error' in result) return setFailure(t(`errors.${result.error}`));
      if (await attempt(() => createAlarm({ childId, alarm: result.alarm }).unwrap())) setAlarm(null);
    },
    resend: (alarmId: string) => attempt(() => resendAlarm({ childId, alarmId }).unwrap()),
    removeAlarm: (alarmId: string) => attempt(() => removeAlarm({ childId, alarmId }).unwrap()),
  };
}
