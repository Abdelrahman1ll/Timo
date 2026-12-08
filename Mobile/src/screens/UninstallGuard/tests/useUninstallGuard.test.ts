import { act, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { renderLogic, signedInStore, signedOutStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
import en from '../locales/en';
import { useUninstallGuard } from '../logic/useUninstallGuard';

const childStore = () => {
  const store = signedInStore();
  store.dispatch(sessionActions.userUpdated({ ...USER, role: 'CHILD' }));
  return store;
};
const reply = (status: number) => jest.fn(async () => new Response(status === 204 ? null : JSON.stringify({ message: 'x' }), { status }));
const deviceOwnerCapabilities = {
  usageAccess: true,
  overlay: true,
  exactAlarms: true,
  batteryUnrestricted: true,
  monitoring: true,
  monitoringConfigured: true,
  deviceAdmin: true,
  deviceOwner: true,
  uninstallBlocked: true,
  servicesProtected: true,
  guard: true,
};
const original = global.fetch;
afterEach(() => {
  global.fetch = original;
  jest.restoreAllMocks();
});

describe('useUninstallGuard', () => {
  it('tells apart a child, someone signed out and a parent', async () => {
    expect((await renderLogic(useUninstallGuard, childStore())).result.current.mode).toBe('child');
    expect((await renderLogic(useUninstallGuard, signedOutStore())).result.current.mode).toBe('signedOut');
    expect((await renderLogic(useUninstallGuard, signedInStore())).result.current.mode).toBe('notChild');
  });

  it('asks for a password before calling the server', async () => {
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await act(async () => result.current.submit());
    expect(result.current.failure).toBe(en.errors.empty);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('opens the removal screens when the parent password is right', async () => {
    jest.spyOn(wellbeing, 'getCapabilities').mockResolvedValue(deviceOwnerCapabilities);
    global.fetch = reply(204) as unknown as typeof fetch;
    const unlock = jest.spyOn(wellbeing, 'unlockGuard');
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await act(async () => result.current.setPassword('parent-secret'));
    await act(async () => result.current.submit());
    await waitFor(() => expect(result.current.unlocked).toBe(true));
    expect(unlock).toHaveBeenCalledTimes(1);
    expect(result.current.password).toBe('');
  });

  it('stays locked on a wrong password', async () => {
    jest.spyOn(wellbeing, 'getCapabilities').mockResolvedValue(deviceOwnerCapabilities);
    global.fetch = reply(403) as unknown as typeof fetch;
    const unlock = jest.spyOn(wellbeing, 'unlockGuard');
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await act(async () => result.current.setPassword('guess'));
    await act(async () => result.current.submit());
    await waitFor(() => expect(result.current.failure).toBe(en.errors.wrong));
    expect(result.current.unlocked).toBe(false);
    expect(unlock).not.toHaveBeenCalled();
  });

  it('stays locked when the server cannot be reached', async () => {
    jest.spyOn(wellbeing, 'getCapabilities').mockResolvedValue(deviceOwnerCapabilities);
    const unlock = jest.spyOn(wellbeing, 'unlockGuard');
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await act(async () => result.current.setPassword('parent-secret'));
    await act(async () => result.current.submit());
    await waitFor(() => expect(result.current.failure).toBe(en.errors.network));
    expect(unlock).not.toHaveBeenCalled();
  });

  it('does not ask for parent credentials or unlock removal on a regular install', async () => {
    const unlock = jest.spyOn(wellbeing, 'unlockGuard');
    const { result } = await renderLogic(useUninstallGuard, childStore());
    const fetchCallsBeforeSubmit = (global.fetch as jest.Mock).mock.calls.length;
    await act(async () => result.current.setPassword('parent-secret'));
    await act(async () => result.current.submit());
    expect(result.current.failure).toBe(en.errors.notManaged);
    expect((global.fetch as jest.Mock).mock.calls).toHaveLength(fetchCallsBeforeSubmit);
    expect(unlock).not.toHaveBeenCalled();
  });

  it('leads to the forgotten password page and to sign in', async () => {
    const { result } = await renderLogic(useUninstallGuard, signedOutStore());
    await act(async () => result.current.forgot());
    expect(router.push).toHaveBeenCalledWith('/forgot-password');
    await act(async () => result.current.signIn());
    expect(router.replace).toHaveBeenCalledWith('/auth');
  });
});
