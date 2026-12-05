import { act } from '@testing-library/react-native';
import { makeApp, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { useFocus } from '../logic/useFocus';

describe('useFocus', () => {
  it('starts with the chosen length and records a stop', async () => {
    const store = signedInStore({ applications: [makeApp({ blockInFocus: true })] });
    const { result } = await renderLogic(useFocus, store);
    await act(async () => result.current.setMinutes(50));
    await act(async () => result.current.start());
    expect(store.getState().data.focus).toMatchObject({ plannedMinutes: 50, blockedApps: ['ios:selection:a'] });
    // Without the native module nothing can be blocked, and the screen must say so.
    expect(result.current.canBlock).toBe(false);
    await act(async () => result.current.stop());
    expect(store.getState().data.focus).toBeNull();
    expect(queued(store)[0]).toMatchObject({ type: 'focus.save' });
  });
});
