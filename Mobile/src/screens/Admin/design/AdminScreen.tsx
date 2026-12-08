import { router } from 'expo-router';
import { Settings, ShieldCheck, UserCog } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, View } from 'react-native';
import { api } from '../../../shared/api/api';
import { enterMaintenance, switchToAccount } from '../../../shared/services/accountSwitch';
import { deviceInfo } from '../../../shared/services/device';
import { accountVault, tokenStore, type SavedAccount } from '../../../shared/services/secureStorage';
import { useAppDispatch, useAppSelector } from '../../../shared/store/hooks';
import { sessionActions } from '../../../shared/store/session';
import { space } from '../../../shared/theme/tokens';
import { useTheme } from '../../../shared/theme/useTheme';
import { AppText, Button, IconButton, Input } from '../../../shared/ui/controls';
import { Notice, Sheet } from '../../../shared/ui/feedback';
import { Card, ListItem, Screen, Section } from '../../../shared/ui/layout';

export function AdminScreen() {
  const { t } = useTranslation('admin');
  const { colors } = useTheme();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.session.user);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accounts, setAccounts] = useState<SavedAccount[]>([]);
  const [messageError, setMessageError] = useState(false);
  const [profileError, setProfileError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [customerError, setCustomerError] = useState(false);

  // Admin profile editing state
  const [name, setName] = useState(user?.name ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwSaved, setPwSaved] = useState(false);

  // Add second personal account state
  const [addEmail, setAddEmail] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addError, setAddError] = useState(false);
  const [messageTitle, setMessageTitle] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [messageSent, setMessageSent] = useState(false);

  const overview = api.useAdminOverviewQuery(search.trim() || undefined);
  const detail = api.useAdminUserDetailQuery(selectedId ?? '', { skip: !selectedId });
  const [impersonate, { isLoading: impersonating }] = api.useAdminImpersonateMutation();
  const [removeDevice, { isLoading: removingDevice }] = api.useAdminRemoveDeviceMutation();
  const [messageCustomer, { isLoading: sendingMessage }] = api.useAdminMessageUserMutation();
  const [removeCustomer, { isLoading: removingCustomer }] = api.useAdminRemoveUserMutation();
  const [updateProfile, { isLoading: savingName }] = api.useUpdateProfileMutation();
  const [changePassword, { isLoading: changingPassword }] = api.useChangePasswordMutation();
  const [login, { isLoading: adding }] = api.useLoginMutation();

  useEffect(() => {
    void accountVault.list().then(setAccounts);
  }, [accountOpen, user?.id]);

  const totals = overview.data?.totals;
  const stats = totals
    ? [
        [t('usersCount'), totals.users],
        [t('activeToday'), totals.activeToday],
        [t('devices'), totals.devices],
        [t('screenMinutes'), totals.screenMinutes],
        [t('focusMinutes'), totals.focusMinutes],
        [t('tasks'), totals.tasks],
      ]
    : [];

  const handleMaintenance = async (customerId: string) => {
    setCustomerError(false);
    try {
      const tokens = await tokenStore.get();
      if (!user || !tokens) return;
      await accountVault.upsert({ user, deviceId: null, ...tokens });
      const session = await impersonate(customerId).unwrap();
      await enterMaintenance({
        user: session.user,
        deviceId: session.deviceId,
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      }, { user, deviceId: null, ...tokens });
    } catch {
      setCustomerError(true);
    }
  };

  const handleAddAccount = async () => {
    setAddError(false);
    try {
      const device = await deviceInfo();
      const session = await login({ email: addEmail.trim().toLowerCase(), password: addPassword, device }).unwrap();
      const next = await accountVault.upsert({
        user: session.user,
        deviceId: session.deviceId,
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      });
      setAccounts(next);
      setAddEmail('');
      setAddPassword('');
    } catch {
      setAddError(true);
    }
  };

  const handleSendMessage = async () => {
    if (!messageTitle.trim() || !messageBody.trim() || !detail.data) return;
    setMessageError(false);
    setMessageSent(false);
    try {
      await messageCustomer({ userId: detail.data.user.id, title: messageTitle.trim(), body: messageBody.trim() }).unwrap();
      setMessageTitle('');
      setMessageBody('');
      setMessageSent(true);
    } catch {
      setMessageError(true);
    }
  };

  const handleRemoveCustomer = async (customerId: string) => {
    setCustomerError(false);
    try {
      await removeCustomer(customerId).unwrap();
      setSelectedId(null);
    } catch {
      setCustomerError(true);
    }
  };

  const handleSaveName = async () => {
    if (!name.trim()) return;
    setProfileError(false);
    try {
      dispatch(sessionActions.userUpdated(await updateProfile({ name: name.trim() }).unwrap()));
    } catch {
      setProfileError(true);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || newPassword.length < 8) return;
    setPasswordError(false);
    try {
      await changePassword({ currentPassword, newPassword }).unwrap();
      setCurrentPassword('');
      setNewPassword('');
      setPwSaved(true);
    } catch {
      setPasswordError(true);
    }
  };

  const handleSignOut = async () => {
    await tokenStore.clear();
    dispatch(sessionActions.signedOut());
    router.replace('/auth');
  };

  return (
    <Screen
      testID="admin-screen"
      title={t('title')}
      subtitle={t('subtitle')}
      action={
        <View style={{ flexDirection: 'row', gap: space.xs }}>
          <IconButton icon={Settings} label={t('settingsBtn')} onPress={() => router.push('/settings')} />
          <IconButton icon={UserCog} label={t('accountBtn')} onPress={() => setAccountOpen(true)} testID="admin-account-btn" />
        </View>
      }
    >
      {overview.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {stats.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {stats.map(([label, value]) => (
            <Card key={String(label)} style={{ flexBasis: '47%', flexGrow: 1 }}>
              <AppText variant="label" tone="muted">
                {label}
              </AppText>
              <AppText variant="title">{String(value)}</AppText>
            </Card>
          ))}
        </View>
      ) : null}

      <Section title={t('customers')}>
        <Input label={t('search')} value={search} onChangeText={setSearch} testID="admin-search" />
        {overview.data?.users.length === 0 ? <AppText tone="muted">{t('noCustomers')}</AppText> : null}
        {overview.data?.users.map((c) => (
          <ListItem
            key={c.id}
            title={`${c.name} (${c.role})`}
            subtitle={`${c.email}\n${t('customerSummary', { devices: c.devicesCount, screen: c.screenMinutes, focus: c.focusMinutes, tasks: c.tasksCount })}`}
            onPress={() => setSelectedId(c.id)}
            testID={`admin-user-${c.id}`}
          />
        ))}
      </Section>

      <Sheet visible={!!selectedId} onClose={() => setSelectedId(null)} title={detail.data?.user.name ?? ''}>
        {detail.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
        {detail.data ? (
          <View style={{ gap: space.md }}>
            {customerError ? <Notice tone="coral" message={t('requestFailed')} /> : null}
            <AppText tone="muted">{detail.data.user.email}</AppText>
            <Button
              label={t('enterMaintenance')}
              loading={impersonating}
              onPress={() => void handleMaintenance(detail.data!.user.id)}
              testID="admin-impersonate"
            />
            <Section title={t('messageTitle')}>
              <Input label={t('messageSubject')} value={messageTitle} onChangeText={setMessageTitle} maxLength={120} />
              <Input label={t('messageBody')} value={messageBody} onChangeText={setMessageBody} maxLength={500} multiline />
              {messageError ? <Notice tone="coral" message={t('requestFailed')} /> : null}
              {messageSent ? <Notice tone="teal" message={t('messageSent')} /> : null}
              <Button
                kind="secondary"
                label={t('sendMessage')}
                loading={sendingMessage}
                onPress={() => void handleSendMessage()}
              />
            </Section>
            <Section title={t('devicesTitle')}>
              {detail.data.devices.map((d) => (
                <ListItem
                  key={d.id}
                  title={`${d.name} (${d.platform})`}
                  trailing={
                    <Button
                      kind="plain"
                      label={t('removeDevice')}
                      loading={removingDevice}
                      onPress={() => void removeDevice({ userId: detail.data!.user.id, deviceId: d.id }).unwrap().catch(() => setCustomerError(true))}
                    />
                  }
                />
              ))}
            </Section>
            <Section title={t('appsTitle')}>
              {detail.data.apps.slice(0, 15).map((a) => (
                <ListItem
                  key={a.id}
                  title={a.displayName}
                  subtitle={a.limit?.dailyMinutes !== null && a.limit?.dailyMinutes !== undefined ? `${a.limit.dailyMinutes}m` : a.appIdentifier}
                />
              ))}
            </Section>
            <Button
              kind="danger"
              label={t('deleteCustomer')}
              loading={removingCustomer}
              onPress={() => {
                if (!detail.data) return;
                Alert.alert(t('deleteConfirmTitle'), t('deleteConfirmBody'), [
                  { text: t('common:cancel'), style: 'cancel' },
                  {
                    text: t('common:delete'), style: 'destructive',
                    onPress: () => void handleRemoveCustomer(detail.data!.user.id),
                  },
                ]);
              }}
            />
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={accountOpen} onClose={() => setAccountOpen(false)} title={t('accountSheet')}>
        <View style={{ gap: space.md }}>
          <Section title={t('savedAccounts')}>
            {accounts.map((acc) => {
              const current = acc.user.id === user?.id;
              return (
                <ListItem
                  key={acc.user.id}
                  leading={<ShieldCheck size={20} color={acc.user.role === 'ADMIN' ? colors.primary : colors.muted} />}
                  title={acc.user.name}
                  subtitle={`${acc.user.email} · ${acc.user.role === 'ADMIN' ? t('adminLabel') : acc.user.role}`}
                  trailing={
                    current ? (
                      <AppText variant="label" tone="teal">
                        {t('currentBadge')}
                      </AppText>
                    ) : (
                      <Button
                        kind="secondary"
                        label={t('switchBtn')}
                        onPress={() => {
                          setAccountOpen(false);
                          void switchToAccount(acc);
                        }}
                        testID={`switch-${acc.user.id}`}
                      />
                    )
                  }
                />
              );
            })}
          </Section>

          <Section title={t('addAccount')}>
            <Input label={t('addEmail')} value={addEmail} onChangeText={setAddEmail} autoCapitalize="none" keyboardType="email-address" />
            <Input label={t('addPassword')} value={addPassword} onChangeText={setAddPassword} secureTextEntry />
            {addError ? <Notice tone="coral" message={t('addFailed')} /> : null}
            <Button kind="secondary" label={t('addSubmit')} loading={adding} onPress={() => void handleAddAccount()} testID="admin-add-account" />
          </Section>

          <Section title={t('nameLabel')}>
            <Input label={t('nameLabel')} value={name} onChangeText={setName} />
            {profileError ? <Notice tone="coral" message={t('requestFailed')} /> : null}
            <Button kind="secondary" label={t('saveName')} loading={savingName} onPress={() => void handleSaveName()} />
          </Section>

          <Section title={t('passwordTitle')}>
            <Input label={t('currentPassword')} value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
            <Input label={t('newPassword')} value={newPassword} onChangeText={setNewPassword} secureTextEntry />
            {passwordError ? <Notice tone="coral" message={t('requestFailed')} /> : null}
            {pwSaved ? <Notice tone="teal" message={t('passwordChanged')} /> : null}
            <Button kind="secondary" label={t('passwordTitle')} loading={changingPassword} onPress={() => void handleChangePassword()} />
          </Section>

          <Button kind="danger" label={t('signOut')} onPress={() => void handleSignOut()} />
        </View>
      </Sheet>
    </Screen>
  );
}
