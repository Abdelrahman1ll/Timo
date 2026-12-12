import { act } from '@testing-library/react-native';
import { api } from '../../../shared/api/api';
import { tokenStore } from '../../../shared/services/secureStorage';
import { sessionActions } from '../../../shared/store/session';
import { makeTask, renderLogic, signedInStore, USER } from '../../../shared/testing/app';
import { dataActions } from '../../../shared/store/data';
import { useProfile } from '../logic/useProfile';
import en from '../locales/en';

describe('useProfile', () => {
  it('warns once before signing out with unsent changes', async () => {
    const store = signedInStore();
    store.dispatch(dataActions.enqueued({ key: 'k', op: { type: 'task.delete', id: makeTask().id } }));
    const { result } = await renderLogic(useProfile, store);
    await act(async () => result.current.signOut());
    expect(result.current.message?.text).toBe(en.unsynced);
    expect(store.getState().session.status).toBe('signedIn');
    await act(async () => result.current.signOut());
    expect(store.getState().session.status).toBe('signedOut');
    expect(store.getState().data.outbox).toHaveLength(0);
  });

  describe('a child linked to a parent', () => {
    const mutation = (result: () => Promise<void>) => {
      const trigger = jest.fn(() => ({ unwrap: result }));
      return [trigger, { isLoading: false }] as never;
    };
    const childStore = () => {
      const store = signedInStore();
      store.dispatch(sessionActions.userUpdated({ ...USER, role: 'CHILD' } as never));
      return store;
    };
    const refused = () => {
      const failed = Promise.reject({ status: 403 });
      failed.catch(() => {});
      return failed;
    };
    beforeEach(() => {
      jest.spyOn(api, 'usePairingStatusQuery').mockReturnValue({ data: { status: 'CONNECTED' } } as never);
      jest.spyOn(tokenStore, 'get').mockResolvedValue({ accessToken: 'a', refreshToken: 'r' } as never);
    });
    afterEach(() => jest.restoreAllMocks());

    it('asks for the parent password before signing out, and stays signed in when it is wrong', async () => {
      const logout = mutation(refused);
      jest.spyOn(api, 'useLogoutMutation').mockReturnValue(logout);
      const store = childStore();
      const { result } = await renderLogic(useProfile, store);
      await act(async () => result.current.signOut());
      expect(result.current.approval).toEqual({ kind: 'signOut' });
      expect((logout as unknown as [jest.Mock])[0]).not.toHaveBeenCalled();
      await act(async () => result.current.approve('guess'));
      expect((logout as unknown as [jest.Mock])[0]).toHaveBeenCalledWith({ refreshToken: 'r', parentPassword: 'guess' });
      expect(result.current.approvalError).toBe('wrong');
      expect(store.getState().session.status).toBe('signedIn');
    });

    it('signs out once the parent password is accepted', async () => {
      jest.spyOn(api, 'useLogoutMutation').mockReturnValue(mutation(() => Promise.resolve()));
      const store = childStore();
      const { result } = await renderLogic(useProfile, store);
      await act(async () => result.current.signOut());
      await act(async () => result.current.approve('parent-pass'));
      expect(store.getState().session.status).toBe('signedOut');
    });

    it('deletes the account with the parent password, not the child’s', async () => {
      const remove = mutation(() => Promise.resolve());
      jest.spyOn(api, 'useDeleteAccountMutation').mockReturnValue(remove);
      const store = childStore();
      const { result } = await renderLogic(useProfile, store);
      await act(async () => result.current.deleteAccount());
      expect(result.current.approval).toEqual({ kind: 'deleteAccount' });
      await act(async () => result.current.approve('parent-pass'));
      expect((remove as unknown as [jest.Mock])[0]).toHaveBeenCalledWith({ parentPassword: 'parent-pass' });
      expect(store.getState().session.status).toBe('signedOut');
    });

    it('removes another phone only with the parent password', async () => {
      const remove = mutation(() => Promise.resolve());
      jest.spyOn(api, 'useRemoveDeviceMutation').mockReturnValue(remove);
      const store = childStore();
      const { result } = await renderLogic(useProfile, store);
      await act(async () => void result.current.removeDevice('device-2'));
      expect((remove as unknown as [jest.Mock])[0]).not.toHaveBeenCalled();
      await act(async () => result.current.approve('parent-pass'));
      expect((remove as unknown as [jest.Mock])[0]).toHaveBeenCalledWith({ id: 'device-2', parentPassword: 'parent-pass' });
      expect(result.current.approval).toBeNull();
      expect(store.getState().session.status).toBe('signedIn');
    });
  });
});
