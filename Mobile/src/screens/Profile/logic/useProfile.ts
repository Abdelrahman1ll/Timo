import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../shared/api/api';
import { errorMessage } from '../../../shared/api/baseQuery';
import { flushOutbox } from '../../../shared/offline/flush';
import { tokenStore } from '../../../shared/services/secureStorage';
import { sessionActions } from '../../../shared/store/session';
import { useAppDispatch, useAppSelector } from '../../../shared/store/hooks';

export function useProfile() {
  const dispatch = useAppDispatch();
  const { t } = useTranslation('profile');
  const { user, deviceId } = useAppSelector((s) => s.session);
  const devices = api.useDevicesQuery();
  const [removeDevice, deviceRemoval] = api.useRemoveDeviceMutation();
  const [updateProfile, profileUpdate] = api.useUpdateProfileMutation();
  const [changePassword, passwordState] = api.useChangePasswordMutation();
  const [deleteAccount, deleteState] = api.useDeleteAccountMutation();
  const [logout] = api.useLogoutMutation();
  const [name, setName] = useState(user?.name ?? '');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [warned, setWarned] = useState(false);

  const attempt = async (action: () => Promise<unknown>) => {
    setMessage(null);
    try {
      await action();
      return true;
    } catch (error) {
      setMessage({ text: errorMessage(error) ?? t('failed'), ok: false });
      return false;
    }
  };

  const leave = async () => {
    await tokenStore.clear();
    api.util.resetApiState();
    dispatch(sessionActions.signedOut());
    dispatch(api.util.resetApiState());
  };

  return {
    user,
    deviceId,
    devices: devices.data ?? [],
    name,
    setName,
    current,
    setCurrent,
    next,
    setNext,
    confirmPassword,
    setConfirmPassword,
    message,
    busy: passwordState.isLoading || deleteState.isLoading,
    savingName: profileUpdate.isLoading,
    removingDevice: deviceRemoval.isLoading,
    saveName: () => attempt(async () => dispatch(sessionActions.userUpdated(await updateProfile({ name: name.trim() }).unwrap()))),
    removeDevice: (id: string) => attempt(() => removeDevice(id).unwrap()),
    changePassword: async () => {
      if (await attempt(() => changePassword({ currentPassword: current, newPassword: next }).unwrap())) {
        setCurrent('');
        setNext('');
        setMessage({ text: t('changed'), ok: true });
      }
    },
    signOut: async () => {
      const synced = await dispatch(flushOutbox());
      if (!synced && !warned) {
        setWarned(true);
        return setMessage({ text: t('unsynced'), ok: false });
      }
      const tokens = await tokenStore.get();
      // Best effort: signing out locally must work offline.
      if (tokens) await logout({ refreshToken: tokens.refreshToken });
      await leave();
    },
    deleteAccount: async () => {
      if (await attempt(() => deleteAccount({ password: confirmPassword }).unwrap())) await leave();
    },
  };
}
