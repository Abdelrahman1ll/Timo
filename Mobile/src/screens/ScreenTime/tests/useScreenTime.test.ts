import { act } from '@testing-library/react-native';
import { makeApp, makeLimit, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { useScreenTime } from '../logic/useScreenTime';

describe('useScreenTime', () => {
  it('never invents measurements without the native module', async () => {
    const { result } = await renderLogic(useScreenTime);
    expect(result.current.available).toBe(false);
    expect(result.current.measured).toBe(false);
    expect(result.current.totalMinutes).toBeNull();
  });

  it('knows when a parent manages the phone', async () => {
    const restrictions = [{ id: 'r', appIdentifier: '*', appName: '', blocked: true, dailyMinutes: null, dayOverrides: null, blockWindows: null }];
    const { result } = await renderLogic(useScreenTime, signedInStore({ restrictions }));
    expect(result.current.managed).toBe(true);
  });

  it('grants a temporary exception', async () => {
    const store = signedInStore({ applications: [makeApp()], limits: [makeLimit()] });
    const { result } = await renderLogic(useScreenTime, store);
    await act(async () => result.current.allow('limit-1'));
    expect(queued(store)[0]).toMatchObject({ type: 'limit.exception', limitId: 'limit-1' });
    expect(result.current.limits[0].exceptionsLeft).toBe(1);
  });
});
