import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { wellbeing } from '../../../modules/timo-wellbeing';
import { api } from '../../shared/api/api';
import { Button, Input } from '../../shared/ui/controls';
import { Sheet } from '../../shared/ui/feedback';

/** On a child's phone: asks for the parent's password before a permission can be changed. */
export function ParentPasswordSheet({ onApproved, onClose }: { onApproved: () => void; onClose: () => void }) {
  const { t } = useTranslation('screenTime');
  const [verify, verifying] = api.useVerifyRemovalPasswordMutation();
  const [password, setPassword] = useState('');
  const [failure, setFailure] = useState<'parentPasswordWrong' | 'parentPasswordOffline' | null>(null);

  const confirm = async () => {
    setFailure(null);
    try {
      await verify({ password, action: 'PERMISSIONS' }).unwrap();
    } catch (error) {
      setFailure((error as { status?: unknown }).status === 403 ? 'parentPasswordWrong' : 'parentPasswordOffline');
      return;
    }
    await wellbeing.allowSettingsChange();
    onApproved();
  };

  return (
    <Sheet visible title={t('parentPassword')} onClose={onClose} closeDisabled={verifying.isLoading}>
      <Input
        testID="permission-parent-password"
        label={t('parentPassword')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        error={failure ? t(failure) : null}
      />
      <Button testID="permission-password-confirm" label={t('confirm')} loading={verifying.isLoading} disabled={!password} onPress={() => void confirm()} />
    </Sheet>
  );
}
