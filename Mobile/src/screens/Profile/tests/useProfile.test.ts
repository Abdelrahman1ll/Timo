import { act } from '@testing-library/react-native';
import { makeTask, renderLogic, signedInStore } from '../../../shared/testing/app';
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
});
