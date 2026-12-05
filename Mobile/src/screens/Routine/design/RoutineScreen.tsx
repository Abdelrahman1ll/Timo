import { Sunrise } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText, Button, Input, Toggle } from '../../../shared/ui/controls';
import { CheckCircle, Empty, Sheet } from '../../../shared/ui/feedback';
import { Card, ListItem, Screen } from '../../../shared/ui/layout';
import { ItemEditor } from '../ItemEditor';
import { useRoutine } from '../logic/useRoutine';

export function RoutineScreen() {
  const { t } = useTranslation('routine');
  const model = useRoutine();
  return (
    <Screen testID="routine-screen" title={t('title')} back>
      {model.routines.length === 0 ? <Empty icon={Sunrise} message={t('empty')} /> : null}
      {model.routines.map((routine) => (
        <Card key={routine.id}>
          <Toggle label={routine.name} hint={t('active')} value={routine.isActive} onChange={(v) => model.setActive(routine.id, v)} />
          {routine.items.length === 0 ? <AppText tone="muted">{t('noItems')}</AppText> : null}
          {routine.items.map((item) => (
            <ListItem
              key={item.id}
              testID={`item-${item.title}`}
              title={item.title}
              subtitle={`${item.startTime}${item.endTime ? `–${item.endTime}` : ''}${item.today ? '' : ` (${t('notToday')})`}`}
              leading={item.today ? <CheckCircle testID={`item-check-${item.title}`} label={item.title} checked={item.done} onPress={() => model.toggle(item.id, !item.done)} /> : undefined}
              onPress={() => model.editItem(item)}
            />
          ))}
          <Button testID={`add-item-${routine.name}`} kind="secondary" label={t('addItem')} onPress={() => model.addItem(routine.id)} />
          <Button kind="plain" label={t('remove')} onPress={() => model.removeRoutine(routine.id)} />
        </Card>
      ))}
      <Card>
        <Input testID="routine-name" label={t('newRoutine')} value={model.name} onChangeText={model.setName} onSubmitEditing={model.create} maxLength={80} />
        <Button testID="routine-create" label={t('create')} onPress={model.create} disabled={!model.name.trim()} />
      </Card>
      <Sheet visible={!!model.editing} title={model.editing?.isNew ? t('addItem') : t('editItem')} onClose={model.close}>
        {model.editing ? <ItemEditor key={model.editing.item.id} initial={model.editing.item} isNew={model.editing.isNew} onSave={model.saveItem} onDelete={model.removeItem} /> : null}
      </Sheet>
    </Screen>
  );
}
