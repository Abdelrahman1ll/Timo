import { act, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { renderLogic, signedInStore, signedOutStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
import { useUninstallGuard } from '../logic/useUninstallGuard';

const childStore = () => {
  const store = signedInStore();
  store.dispatch(sessionActions.userUpdated({ ...USER, role: 'CHILD' }));
  return store;
};
const all = {
  usageAccess: true,
  overlay: true,
  exactAlarms: true,
  batteryUnrestricted: true,
  monitoring: true,
  monitoringConfigured: true,
  deviceAdmin: true,
  deviceOwner: false,
  uninstallWatch: true,
  uninstallBlocked: false,
  servicesProtected: false,
  wholePhoneLimitActive: false,
  guard: true,
};
beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'));
afterEach(() => jest.restoreAllMocks());

describe('useUninstallGuard', () => {
  it('tells apart a child, someone signed out and a parent', async () => {
    expect((await renderLogic(useUninstallGuard, childStore())).result.current.mode).toBe('child');
    expect((await renderLogic(useUninstallGuard, signedOutStore())).result.current.mode).toBe('signedOut');
    expect((await renderLogic(useUninstallGuard, signedInStore())).result.current.mode).toBe('notChild');
  });

  it('is protected once administrator access and its two guards are on', async () => {
    jest.spyOn(wellbeing, 'getCapabilities').mockResolvedValue(all);
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await waitFor(() => expect(result.current.protected).toBe(true));
  });

  it('lists what is still missing', async () => {
    jest.spyOn(wellbeing, 'getCapabilities').mockResolvedValue({ ...all, deviceAdmin: false, uninstallWatch: false });
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await waitFor(() => expect(result.current.missing).toEqual(['deviceAdmin', 'uninstallWatch']));
    expect(result.current.protected).toBe(false);
  });

  it('on an iPhone needs only the lock on deleting apps', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    jest.spyOn(wellbeing, 'getCapabilities').mockResolvedValue(all);
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await waitFor(() => expect(result.current.missing).toEqual(['removalGuard']));
  });

  it('says so when iOS refuses to turn the lock on', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    jest.spyOn(wellbeing, 'requestPermission').mockRejectedValue(new Error('not a child account'));
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await act(async () => result.current.grant('removalGuard'));
    expect(result.current.grantFailed).toBe(true);
  });
});
