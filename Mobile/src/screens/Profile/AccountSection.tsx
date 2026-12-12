import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppText, Button, Input } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';
import { Card, Section } from '../../shared/ui/layout';
import type { useProfile } from './logic/useProfile';

export function AccountSection({ model }: { model: ReturnType<typeof useProfile> }) {
  const { t } = useTranslation('profile');
  const [panel, setPanel] = useState<'password' | 'delete' | null>(null);
  return (
    <Section title={t('account')}>
      <Card>
        <Input testID="profile-name" label={t('name')} value={model.name} onChangeText={model.setName} maxLength={80} />
        <Button kind="secondary" label={t('saveName')} loading={model.savingName} onPress={() => void model.saveName()} disabled={!model.name.trim() || model.name === model.user?.name} />
      </Card>
      {model.message ? <Notice testID="profile-message" tone={model.message.ok ? 'teal' : 'coral'} message={model.message.text} /> : null}
      <Button kind="secondary" label={t('password')} onPress={() => setPanel(panel === 'password' ? null : 'password')} />
      {panel === 'password' ? (
        <Card>
          <Input label={t('current')} value={model.current} onChangeText={model.setCurrent} secureTextEntry />
          <Input label={t('next')} value={model.next} onChangeText={model.setNext} secureTextEntry />
          <Button label={t('password')} loading={model.busy} disabled={!model.current || model.next.length < 8} onPress={() => void model.changePassword()} />
        </Card>
      ) : null}
      <Button testID="sign-out" kind="secondary" label={t('signOut')} onPress={() => void model.signOut()} />
      <Button
        testID="delete-account"
        kind="danger"
        label={t('deleteAccount')}
        onPress={() => (model.supervised ? void model.deleteAccount() : setPanel(panel === 'delete' ? null : 'delete'))}
      />
      {panel === 'delete' ? (
        <Card>
          <AppText>{t('deleteWarning')}</AppText>
          <Input label={t('current')} value={model.confirmPassword} onChangeText={model.setConfirmPassword} secureTextEntry />
          <Button kind="danger" label={t('confirmDelete')} loading={model.busy} disabled={!model.confirmPassword} onPress={() => void model.deleteAccount()} />
        </Card>
      ) : null}
    </Section>
  );
}
