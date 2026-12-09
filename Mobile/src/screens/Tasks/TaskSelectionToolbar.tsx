import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../shared/theme/useTheme';
import { Button, AppText } from '../../shared/ui/controls';
import { Notice, Sheet } from '../../shared/ui/feedback';
import { Card, Row } from '../../shared/ui/layout';

export function TaskSelectionToolbar({
  count,
  allSelected,
  busy,
  failure,
  onToggleAll,
  onCancel,
  onDelete,
}: {
  count: number;
  allSelected: boolean;
  busy: boolean;
  failure: string | null;
  onToggleAll: () => void;
  onCancel: () => void;
  onDelete: () => Promise<boolean>;
}) {
  const { t } = useTranslation('tasks');
  const { colors } = useTheme();
  const [confirming, setConfirming] = useState(false);

  const confirmDelete = async () => {
    if (await onDelete()) setConfirming(false);
  };

  return (
    <>
      <Card testID="task-selection-toolbar" style={{ backgroundColor: `${colors.primary}12`, borderWidth: 1, borderColor: `${colors.primary}30` }}>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <AppText testID="task-selection-count" variant="heading">
            {t('selectedCount', { count })}
          </AppText>
          <Button testID="task-selection-cancel" kind="plain" label={t('cancelSelection')} onPress={onCancel} />
        </Row>
        <Row style={{ flexWrap: 'wrap' }}>
          <Button testID="task-selection-all" kind="secondary" label={allSelected ? t('deselectAll') : t('selectAll')} onPress={onToggleAll} />
          <Button testID="task-selection-delete" kind="danger" label={t('deleteSelected')} onPress={() => setConfirming(true)} disabled={busy} />
        </Row>
        {failure ? <Notice testID="task-selection-error" message={failure} /> : null}
      </Card>
      <Sheet
        visible={confirming}
        title={t('confirmDeleteTitle')}
        onClose={() => setConfirming(false)}
        closeDisabled={busy}
      >
        <AppText>{t('confirmDeletePrompt', { count })}</AppText>
        <Row style={{ flexWrap: 'wrap' }}>
          <Button testID="task-selection-keep" kind="secondary" label={t('keepTasks')} onPress={() => setConfirming(false)} disabled={busy} />
          <Button testID="task-selection-confirm-delete" kind="danger" label={t('confirmDelete')} onPress={() => void confirmDelete()} loading={busy} />
        </Row>
      </Sheet>
    </>
  );
}
