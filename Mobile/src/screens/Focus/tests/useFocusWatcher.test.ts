import { waitFor } from '@testing-library/react-native';
import { dataActions } from '../../../shared/store/data';
import { queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { startFocus } from '../logic/session';
import { useFocusWatcher } from '../logic/useFocusWatcher';

describe('useFocusWatcher', () => {
  it('finishes an expired session on any screen', async () => {
    const store = signedInStore();
    store.dispatch(dataActions.focusChanged(startFocus('f', 25, 0, [], 0, Date.now() - 60 * 60_000)));
    await renderLogic(useFocusWatcher, store);
    await waitFor(() => expect(store.getState().data.focus).toBeNull());
    expect(queued(store)[0]).toMatchObject({ type: 'focus.save', session: { status: 'COMPLETED' } });
  });
});
