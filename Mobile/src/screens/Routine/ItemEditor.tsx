import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Input, PickerField, Stepper, Toggle, WeekdayPicker } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';
import { validateItem, type ItemDraft } from './logic/useRoutine';

export function ItemEditor({
  initial,
  isNew,
  onSave,
  onDelete,
}: {
  initial: ItemDraft;
  isNew: boolean;
  onSave: (item: ItemDraft) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation('routine');
  const [item, setItem] = useState(initial);
  const [error, setError] = useState<'title' | 'days' | null>(null);
  const set = (patch: Partial<ItemDraft>) => setItem((current) => ({ ...current, ...patch }));
  return (
    <>
      <Input testID="item-title" label={t('name')} value={item.title} onChangeText={(title) => set({ title })} maxLength={120} />
      <Input label={t('description')} value={item.description ?? ''} onChangeText={(v) => set({ description: v || null })} multiline />
      <PickerField mode="time" label={t('start')} value={item.startTime} onChange={(v) => v && set({ startTime: v })} />
      <PickerField mode="time" label={t('end')} value={item.endTime} onChange={(endTime) => set({ endTime })} />
      <Field label={t('days')}>
        <WeekdayPicker value={item.days} onChange={(days) => set({ days })} />
      </Field>
      <Toggle label={t('reminder')} value={item.reminderOffset !== null} onChange={(on) => set({ reminderOffset: on ? 0 : null })} />
      {item.reminderOffset !== null ? <Stepper label={t('before')} step={5} max={120} value={item.reminderOffset} onChange={(reminderOffset) => set({ reminderOffset })} /> : null}
      {error ? <Notice tone="coral" message={t(`errors.${error}`)} /> : null}
      <Button
        testID="item-save"
        label={t('common:save')}
        onPress={() => {
          const problem = validateItem(item);
          setError(problem);
          if (!problem) onSave(item);
        }}
      />
      {!isNew ? <Button kind="danger" label={t('removeItem')} onPress={() => onDelete(item.id)} /> : null}
    </>
  );
}
