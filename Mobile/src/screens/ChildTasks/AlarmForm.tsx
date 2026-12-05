import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { AssignedTask } from '../../shared/api/types';
import { space } from '../../shared/theme/tokens';
import { Button, Chip, Field, Input, PickerField, Segmented } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';
import { REPEATS, type AlarmDraft } from './logic/draft';

const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs } as const;

export function AlarmForm({ initial, tasks, busy, failure, onSend }: {
  initial: AlarmDraft;
  tasks: AssignedTask[];
  busy: boolean;
  failure: string | null;
  onSend: (draft: AlarmDraft) => void;
}) {
  const { t } = useTranslation('childTasks');
  const [draft, setDraft] = useState(initial);
  const set = (patch: Partial<AlarmDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const open = tasks.filter((task) => task.status !== 'completed' || task.id === draft.taskId);
  return (
    <>
      <Input testID="alarm-title" label={t('alarmTitle')} value={draft.title} onChangeText={(title) => set({ title })} maxLength={120} />
      <Input testID="alarm-message" label={t('message')} value={draft.message} onChangeText={(message) => set({ message })} multiline maxLength={500} />
      <Field label={t('about')}>
        <View style={wrap}>
          <Chip label={t('noTask')} selected={!draft.taskId} onPress={() => set({ taskId: null })} />
          {open.map((task) => (
            <Chip key={task.id} testID={`alarm-task-${task.title}`} label={task.title} selected={draft.taskId === task.id} onPress={() => set({ taskId: task.id, title: draft.title || task.title })} />
          ))}
        </View>
      </Field>
      <Segmented testID="alarm-when" value={draft.later ? 'later' : 'now'} onChange={(value) => set({ later: value === 'later' })} options={[{ value: 'now', label: t('now') }, { value: 'later', label: t('later') }]} />
      {draft.later ? (
        <>
          <PickerField testID="alarm-date" mode="date" label={t('day')} value={draft.date} onChange={(date) => set({ date })} />
          <PickerField testID="alarm-time" mode="time" label={t('time')} value={draft.time} onChange={(time) => set({ time })} />
        </>
      ) : null}
      {draft.taskId ? (
        <Field label={t('repeat')}>
          <View style={wrap}>
            {REPEATS.map((minutes) => (
              <Chip key={minutes} testID={`alarm-repeat-${minutes}`} label={minutes ? t('every', { minutes }) : t('once')} selected={draft.repeatMinutes === minutes} onPress={() => set({ repeatMinutes: minutes })} />
            ))}
          </View>
        </Field>
      ) : null}
      {failure ? <Notice testID="alarm-failure" tone="coral" message={failure} /> : null}
      <Button testID="alarm-send" label={t('send')} loading={busy} onPress={() => onSend(draft)} />
    </>
  );
}
