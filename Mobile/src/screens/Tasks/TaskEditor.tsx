import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { Category, Priority, Recurrence } from '../../shared/api/types';
import type { TaskInput } from '../../shared/offline/ops';
import { newId } from '../../shared/services/device';
import { categoryColors, space } from '../../shared/theme/tokens';
import { Button, Chip, Field, Input, PickerField, Toggle, WeekdayPicker } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';
import { OFFSETS, toggleReminder, validateTask, type TaskError } from './logic/taskForm';

const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs } as const;
const PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const RECURRENCES: Recurrence[] = ['NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM'];

export function TaskEditor({
  initial,
  isNew,
  categories,
  onSave,
  onDelete,
  onPostpone,
  onCreateCategory,
}: {
  initial: TaskInput;
  isNew: boolean;
  categories: Category[];
  onSave: (task: TaskInput) => void;
  onDelete: (id: string) => void;
  onPostpone: (id: string) => void;
  onCreateCategory: (name: string, color: string) => string;
}) {
  const { t } = useTranslation('tasks');
  const [task, setTask] = useState(initial);
  const [categoryName, setCategoryName] = useState('');
  const [error, setError] = useState<TaskError | null>(null);
  const set = (patch: Partial<TaskInput>) => setTask((current) => ({ ...current, ...patch }));

  const addCategory = () => {
    const name = categoryName.trim();
    if (!name) return;
    const existing = categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
    set({ categoryId: existing?.id ?? onCreateCategory(name, categoryColors[categories.length % categoryColors.length]) });
    setCategoryName('');
  };

  const save = () => {
    const problem = validateTask(task);
    setError(problem);
    if (!problem) onSave(task);
  };

  return (
    <>
      <Input testID="task-title" label={t('name')} value={task.title} onChangeText={(title) => set({ title })} maxLength={200} />
      <Input label={t('description')} value={task.description ?? ''} onChangeText={(v) => set({ description: v || null })} multiline />
      <PickerField testID="task-start-date" mode="date" label={t('date')} value={task.date} onChange={(date) => set({ date })} />
      <PickerField testID="task-start" mode="time" label={t('start')} value={task.startTime} onChange={(startTime) => set({ startTime })} />
      <PickerField testID="task-due-date" mode="date" label={t('dueDate')} value={task.dueDate} onChange={(dueDate) => set({ dueDate })} />
      <PickerField testID="task-due-time" mode="time" label={t('due')} value={task.dueTime} onChange={(dueTime) => set({ dueTime })} />
      <Field label={t('priority')}>
        <View style={wrap}>
          {PRIORITIES.map((p) => (
            <Chip key={p} testID={`priority-${p}`} label={t(`priorities.${p}`)} selected={task.priority === p} onPress={() => set({ priority: p })} />
          ))}
        </View>
      </Field>
      <Field label={t('category')}>
        <View style={wrap}>
          <Chip label={t('noCategory')} selected={!task.categoryId} onPress={() => set({ categoryId: null })} />
          {categories.map((c) => (
            <Chip key={c.id} label={c.name} color={c.color} selected={task.categoryId === c.id} onPress={() => set({ categoryId: c.id })} />
          ))}
        </View>
      </Field>
      <Input label={t('newCategory')} value={categoryName} onChangeText={setCategoryName} onSubmitEditing={addCategory} maxLength={60} />
      {categoryName.trim() ? <Button kind="secondary" label={t('addCategory')} onPress={addCategory} /> : null}
      <Field label={t('repeat')}>
        <View style={wrap}>
          {RECURRENCES.map((r) => (
            <Chip key={r} testID={`repeat-${r}`} label={t(`repeats.${r}`)} selected={task.recurrence === r} onPress={() => set({ recurrence: r })} />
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
              testID={`reminder-${offset}`}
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
      <Input label={t('notes')} value={task.notes ?? ''} onChangeText={(v) => set({ notes: v || null })} multiline />
      {error ? <Notice testID="task-error" tone="coral" message={t(`errors.${error}`)} /> : null}
      <Button testID="task-save" label={t('common:save')} onPress={save} />
      {!isNew ? (
        <>
          <Button testID="task-postpone" kind="secondary" label={t('postpone')} onPress={() => onPostpone(task.id)} />
          <Button testID="task-delete" kind="danger" label={t('remove')} onPress={() => onDelete(task.id)} />
        </>
      ) : null}
    </>
  );
}
