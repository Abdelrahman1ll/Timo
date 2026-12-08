import { Plus, Repeat } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../../../shared/ui/controls';
import { Empty, Sheet } from '../../../shared/ui/feedback';
import { Screen } from '../../../shared/ui/layout';
import { HabitCard } from '../HabitCard';
import { HabitEditor } from '../HabitEditor';
import { useHabits } from '../logic/useHabits';

export function HabitsScreen() {
  const { t } = useTranslation('habits');
  const model = useHabits();
  return (
    <Screen testID="habits-screen" title={t('title')} back action={<IconButton testID="habits-add" icon={Plus} tone="primary" label={t('add')} onPress={model.create} />}>
      {model.habits.length === 0 ? <Empty icon={Repeat} message={t('empty')} actionLabel={t('add')} onAction={model.create} /> : null}
      {model.habits.map((entry) => (
        <HabitCard key={entry.habit.id} entry={entry} onLog={(by) => model.log(entry.habit, by)} onEdit={() => model.edit(entry.habit)} />
      ))}
      <Sheet visible={!!model.editing} title={model.editing?.isNew ? t('newHabit') : t('editHabit')} onClose={model.close} closeDisabled={model.busy}>
        {model.editing ? <HabitEditor key={model.editing.habit.id} initial={model.editing.habit} isNew={model.editing.isNew} onSave={model.save} onDelete={model.remove} busy={model.busy} failure={model.failure} /> : null}
      </Sheet>
    </Screen>
  );
}
