import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Priority, Recurrence } from '../../shared/api/types';
import type { TaskInput } from '../../shared/offline/ops';
import { newId } from '../../shared/services/device';
import { space } from '../../shared/theme/tokens';
import { Button, Chip, Field, Input, PickerField, Toggle, WeekdayPicker } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';
import { OFFSETS, toggleReminder, validateTask, withTime, type TaskError } from '../Tasks/logic/taskForm';

const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs } as const;
const PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const RECURRENCES: Recurrence[] = ['NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM'];

/** A task for a child: the fields a parent may set, worded as on the Tasks page. */
export function TaskForm({ initial, isNew, busy, failure, onSave, onDelete }: {
  initial: TaskInput;
  isNew: boolean;
  busy: boolean;
  failure: string | null;
  onSave: (task: TaskInput) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation('tasks');
  const [task, setTask] = useState(initial);
  const [error, setError] = useState<TaskError | null>(null);
  const set = (patch: Partial<TaskInput>) => setTask((current) => ({ ...current, ...patch }));
  const save = () => {
    const problem = validateTask(task);
    setError(problem);
    if (!problem) onSave(task);
  };
  return (
    <>
      <Input testID="assign-title" label={t('name')} value={task.title} onChangeText={(title) => set({ title })} maxLength={200} />
      <Input testID="assign-description" label={t('description')} value={task.description ?? ''} onChangeText={(v) => set({ description: v || null })} multiline maxLength={2000} />
      <PickerField testID="assign-start-date" mode="date" label={t('date')} value={task.date} onChange={(date) => set({ date })} />
      <PickerField testID="assign-start-time" mode="time" label={t('start')} value={task.startTime} onChange={(startTime) => setTask((current) => withTime(current, { startTime }, newId))} />
      <PickerField testID="assign-due-date" mode="date" label={t('dueDate')} value={task.dueDate} onChange={(dueDate) => set({ dueDate })} />
      <PickerField testID="assign-due" mode="time" label={t('due')} value={task.dueTime} onChange={(dueTime) => setTask((current) => withTime(current, { dueTime }, newId))} />
      <Field label={t('priority')}>
        <View style={wrap}>
          {PRIORITIES.map((p) => (
            <Chip key={p} testID={`assign-priority-${p}`} label={t(`priorities.${p}`)} selected={task.priority === p} onPress={() => set({ priority: p })} />
          ))}
        </View>
      </Field>
      <Field label={t('repeat')}>
        <View style={wrap}>
          {RECURRENCES.map((r) => (
            <Chip key={r} testID={`assign-repeat-${r}`} label={t(`repeats.${r}`)} selected={task.recurrence === r} onPress={() => set({ recurrence: r })} />
          ))}
        </View>
      </Field>
      {task.recurrence === 'CUSTOM' ? <WeekdayPicker value={task.recurrenceDays} onChange={(recurrenceDays) => set({ recurrenceDays })} /> : null}
      {task.recurrence !== 'NONE' ? <PickerField mode="date" label={t('repeatUntil')} value={task.recurrenceEnd} onChange={(recurrenceEnd) => set({ recurrenceEnd })} /> : null}
      <Field label={t('reminders')}>
        <View style={wrap}>
          {OFFSETS.map((offset) => (
            <Chip
              key={offset}
              testID={`assign-reminder-${offset}`}
              label={t(`offsets.${offset}`)}
              selected={task.reminders.some((r) => r.offsetMinutes === offset)}
              onPress={() => setTask((current) => toggleReminder(current, offset, newId))}
            />
          ))}
        </View>
      </Field>
      {task.reminders.length ? (
        <Toggle label={t('alarm')} value={task.reminders.every((r) => r.isAlarm)} onChange={(isAlarm) => set({ reminders: task.reminders.map((r) => ({ ...r, isAlarm })) })} />
      ) : null}
      {error ? <Notice testID="assign-error" tone="coral" message={t(`errors.${error}`)} /> : null}
      {failure ? <Notice testID="assign-failure" tone="coral" message={failure} /> : null}
      <Button testID="assign-save" label={t('common:save')} loading={busy} onPress={save} />
      {!isNew ? <Button testID="assign-delete" kind="danger" label={t('remove')} onPress={() => onDelete(task.id)} /> : null}
    </>
  );
}
