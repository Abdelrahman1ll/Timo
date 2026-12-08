import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { categoryColors, space } from '../../shared/theme/tokens';
import { Button, Chip, Field, Input, PickerField, Segmented, Stepper, Toggle, WeekdayPicker } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';
import { validateHabit, type HabitDraft } from './logic/useHabits';

export function HabitEditor({
  initial,
  isNew,
  onSave,
  onDelete,
  busy = false,
  failure,
}: {
  initial: HabitDraft;
  isNew: boolean;
  onSave: (habit: HabitDraft) => void | Promise<boolean>;
  onDelete: (id: string) => void | Promise<boolean>;
  busy?: boolean;
  failure?: string | null;
}) {
  const { t } = useTranslation('habits');
  const [habit, setHabit] = useState(initial);
  const [error, setError] = useState<'title' | 'days' | null>(null);
  const set = (patch: Partial<HabitDraft>) => setHabit((current) => ({ ...current, ...patch }));
  const weekly = habit.frequency === 'WEEKLY';
  return (
    <View pointerEvents={busy ? 'none' : 'auto'} style={{ gap: space.lg }}>
      <Input testID="habit-title" label={t('name')} value={habit.title} onChangeText={(title) => set({ title })} maxLength={80} />
      <Input label={t('description')} value={habit.description ?? ''} onChangeText={(v) => set({ description: v || null })} multiline />
      <Field label={t('frequency')}>
        <Segmented testID="habit-frequency" value={habit.frequency} onChange={(frequency) => set({ frequency })} options={[{ value: 'DAILY', label: t('daily') }, { value: 'WEEKLY', label: t('weekly') }]} />
      </Field>
      {!weekly ? (
        <Field label={t('days')}>
          <WeekdayPicker value={habit.days} onChange={(days) => set({ days })} />
        </Field>
      ) : null}
      <Stepper testID="habit-target" label={weekly ? t('perWeek') : t('perDay')} min={1} max={50} value={habit.targetCount} onChange={(targetCount) => set({ targetCount })} />
      <Toggle label={t('reminder')} value={habit.reminderTime !== null} onChange={(on) => set({ reminderTime: on ? '09:00' : null })} />
      {habit.reminderTime !== null ? <PickerField mode="time" label={t('time')} value={habit.reminderTime} onChange={(reminderTime) => set({ reminderTime })} /> : null}
      <Field label={t('color')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {categoryColors.map((color, i) => (
            <Chip key={color} label={habit.color === color ? '✓' : String(i + 1)} color={color} selected onPress={() => set({ color })} />
          ))}
        </View>
      </Field>
      {error ? <Notice tone="coral" message={t(`errors.${error}`)} /> : null}
      {failure ? <Notice testID="habit-save-error" tone="coral" message={failure} /> : null}
      <Button
        testID="habit-save"
        label={t('common:save')}
        loading={busy}
        onPress={() => {
          const problem = validateHabit(habit);
          setError(problem);
          if (!problem) void onSave(habit);
        }}
      />
      {!isNew ? <Button kind="danger" label={t('remove')} onPress={() => void onDelete(habit.id)} loading={busy} /> : null}
    </View>
  );
}
