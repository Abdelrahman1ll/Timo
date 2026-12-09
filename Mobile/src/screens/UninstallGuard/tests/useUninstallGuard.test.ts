import { waitFor } from '@testing-library/react-native';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { renderLogic, signedInStore, signedOutStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
import { useUninstallGuard } from '../logic/useUninstallGuard';

const childStore = () => {
  const store = signedInStore();
  store.dispatch(sessionActions.userUpdated({ ...USER, role: 'CHILD' }));
  return store;
};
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
  wholePhoneLimitActive: false,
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

  it('reports protection only when Android Device Owner and uninstall blocking are both active', async () => {
    jest.spyOn(wellbeing, 'getCapabilities').mockResolvedValue(deviceOwnerCapabilities);
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await waitFor(() => expect(result.current.protected).toBe(true));
  });

  it('does not report protection if uninstall blocking is missing', async () => {
    jest.spyOn(wellbeing, 'getCapabilities').mockResolvedValue({ ...deviceOwnerCapabilities, uninstallBlocked: false });
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await waitFor(() => expect(result.current.protected).toBe(false));
  });

  it('does not report protection when the app is not Device Owner', async () => {
    jest.spyOn(wellbeing, 'getCapabilities').mockResolvedValue({ ...deviceOwnerCapabilities, deviceOwner: false });
    const { result } = await renderLogic(useUninstallGuard, childStore());
    await waitFor(() => expect(result.current.protected).toBe(false));
  });
});
