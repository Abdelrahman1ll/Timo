import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../shared/api/api';
import { errorMessage } from '../../../shared/api/baseQuery';
import { flushOutbox } from '../../../shared/offline/flush';
import { tokenStore } from '../../../shared/services/secureStorage';
import { sessionActions } from '../../../shared/store/session';
import { useAppDispatch, useAppSelector } from '../../../shared/store/hooks';

/** What a child linked to a parent is about to do, which takes the parent's password. */
export type Approval = { kind: 'signOut' } | { kind: 'deleteAccount' } | { kind: 'removeDevice'; deviceId: string };

const failureOf = (error: unknown) => ((error as { status?: unknown }).status === 403 ? ('wrong' as const) : ('offline' as const));

export function useProfile() {
  const dispatch = useAppDispatch();
  const { t } = useTranslation('profile');
  const { user, deviceId } = useAppSelector((s) => s.session);
  const devices = api.useDevicesQuery();
  const [removeDevice, deviceRemoval] = api.useRemoveDeviceMutation();
  const [updateProfile, profileUpdate] = api.useUpdateProfileMutation();
  const [changePassword, passwordState] = api.useChangePasswordMutation();
  const [deleteAccount, deleteState] = api.useDeleteAccountMutation();
  const [logout, logoutState] = api.useLogoutMutation();
  const child = user?.role === 'CHILD';
  const pairing = api.usePairingStatusQuery(undefined, { skip: !child });
  /** A child linked to a parent cannot leave their limits on their own. */
  const supervised = child && pairing.data?.status === 'CONNECTED';
  const [approval, setApproval] = useState<Approval | null>(null);
  const [approvalError, setApprovalError] = useState<'wrong' | 'offline' | null>(null);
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

  const ask = (next: Approval) => {
    setMessage(null);
    setApprovalError(null);
    setApproval(next);
  };

  /** Returns false when the unsent changes still need a second press. */
  const readyToLeave = async () => {
    const synced = await dispatch(flushOutbox());
    if (!synced && !warned) {
      setWarned(true);
      setMessage({ text: t('unsynced'), ok: false });
      return false;
    }
    return true;
  };

  /** Runs the step with the parent's password; the server checks it and tells the parent. */
  const approve = async (parentPassword: string) => {
    if (!approval) return;
    setApprovalError(null);
    try {
      if (approval.kind === 'signOut') {
        const tokens = await tokenStore.get();
        if (tokens) await logout({ refreshToken: tokens.refreshToken, parentPassword }).unwrap();
      } else if (approval.kind === 'deleteAccount') {
        await deleteAccount({ parentPassword }).unwrap();
      } else {
        await removeDevice({ id: approval.deviceId, parentPassword }).unwrap();
      }
    } catch (error) {
      setApprovalError(failureOf(error));
      return;
    }
    const done = approval.kind;
    setApproval(null);
    if (done !== 'removeDevice') await leave();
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
    supervised,
    approval,
    approvalError,
    approving: logoutState.isLoading || deleteState.isLoading || deviceRemoval.isLoading,
    approve,
    cancelApproval: () => setApproval(null),
    savingName: profileUpdate.isLoading,
    removingDevice: deviceRemoval.isLoading,
    saveName: () => attempt(async () => dispatch(sessionActions.userUpdated(await updateProfile({ name: name.trim() }).unwrap()))),
    removeDevice: (id: string) => (supervised ? ask({ kind: 'removeDevice', deviceId: id }) : attempt(() => removeDevice({ id }).unwrap())),
    changePassword: async () => {
      if (await attempt(() => changePassword({ currentPassword: current, newPassword: next }).unwrap())) {
        setCurrent('');
        setNext('');
        setMessage({ text: t('changed'), ok: true });
      }
    },
    signOut: async () => {
      if (!(await readyToLeave())) return;
      // Checked by the server, so this one cannot happen offline.
      if (supervised) return ask({ kind: 'signOut' });
      const tokens = await tokenStore.get();
      // Best effort: signing out locally must work offline.
      if (tokens) await logout({ refreshToken: tokens.refreshToken });
      await leave();
    },
    deleteAccount: async () => {
      if (supervised) return ask({ kind: 'deleteAccount' });
      if (await attempt(() => deleteAccount({ password: confirmPassword }).unwrap())) await leave();
    },
  };
}
