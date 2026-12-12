import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppText, Button, Input } from '../../shared/ui/controls';
import { Sheet } from '../../shared/ui/feedback';
import type { Approval } from './logic/useProfile';

/**
 * On a child's phone linked to a parent: signing out, deleting the account or removing a phone takes
 * the parent's password, not the child's. The parent is told of every try.
 */
export function ParentApprovalSheet({
  approval,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  approval: Approval;
  busy: boolean;
  error: 'wrong' | 'offline' | null;
  onConfirm: (parentPassword: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation('profile');
  const [password, setPassword] = useState('');
  return (
    <Sheet visible title={t(`parentApproval.${approval.kind}`)} onClose={onClose} closeDisabled={busy}>
      <AppText>{t('parentApproval.explain')}</AppText>
      <Input
        testID="profile-parent-password"
        label={t('parentApproval.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        error={error ? t(`parentApproval.${error}`) : null}
      />
      <Button
        testID="profile-parent-confirm"
        kind={approval.kind === 'signOut' ? 'primary' : 'danger'}
        label={t('parentApproval.confirm')}
        loading={busy}
        disabled={!password}
        onPress={() => onConfirm(password)}
      />
    </Sheet>
  );
}
