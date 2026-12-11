import NetInfo from '@react-native-community/netinfo';
import * as Updates from 'expo-updates';
import { AppState } from 'react-native';
import { CHECK_WAIT_MS, DOWNLOAD_WAIT_MS, downloadUpdate, updateAtLaunch, watchForUpdates } from '../updates/appUpdate';

jest.mock('expo-updates', () => ({
  isEnabled: true,
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(),
}));
jest.mock('@react-native-community/netinfo', () => ({ fetch: jest.fn(), addEventListener: jest.fn() }));

const check = jest.mocked(Updates.checkForUpdateAsync);
const fetchUpdate = jest.mocked(Updates.fetchUpdateAsync);
const netFetch = jest.mocked(NetInfo.fetch);
const settle = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => {
  jest.clearAllMocks();
  netFetch.mockResolvedValue({ isConnected: true } as never);
  check.mockResolvedValue({ isAvailable: true } as never);
  fetchUpdate.mockResolvedValue({ isNew: true } as never);
});

describe('updating at launch', () => {
  it('downloads a new version and restarts into it', async () => {
    await updateAtLaunch();
    expect(fetchUpdate).toHaveBeenCalled();
    expect(Updates.reloadAsync).toHaveBeenCalled();
  });

  it('opens the app as it is when there is nothing new', async () => {
    check.mockResolvedValue({ isAvailable: false } as never);
    await updateAtLaunch();
    expect(fetchUpdate).not.toHaveBeenCalled();
    expect(Updates.reloadAsync).not.toHaveBeenCalled();
  });

  it('does not ask while offline', async () => {
    netFetch.mockResolvedValue({ isConnected: false } as never);
    await updateAtLaunch();
    expect(check).not.toHaveBeenCalled();
  });

  it('opens the app when the server cannot be reached', async () => {
    check.mockRejectedValue(new Error('down'));
    await expect(updateAtLaunch()).resolves.toBeUndefined();
    expect(Updates.reloadAsync).not.toHaveBeenCalled();
  });

  it('stops waiting for a server that does not answer', async () => {
    jest.useFakeTimers();
    let answer!: (value: never) => void;
    check.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const launch = updateAtLaunch();
    await jest.advanceTimersByTimeAsync(CHECK_WAIT_MS);
    await launch;
    expect(fetchUpdate).not.toHaveBeenCalled();
    answer({ isAvailable: false } as never);
    jest.useRealTimers();
  });

  it('stops waiting for a slow download, without restarting later', async () => {
    jest.useFakeTimers();
    let finish!: (value: never) => void;
    fetchUpdate.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const launch = updateAtLaunch();
    await jest.advanceTimersByTimeAsync(DOWNLOAD_WAIT_MS);
    await launch;
    finish({ isNew: true } as never);
    await jest.advanceTimersByTimeAsync(0);
    expect(Updates.reloadAsync).not.toHaveBeenCalled();
    jest.useRealTimers();
  });
});

describe('updating while the app runs', () => {
  it('downloads once however many ask at the same time', async () => {
    await Promise.all([downloadUpdate(), downloadUpdate()]);
    expect(check).toHaveBeenCalledTimes(1);
    expect(fetchUpdate).toHaveBeenCalledTimes(1);
    expect(Updates.reloadAsync).not.toHaveBeenCalled();
  });

  it('looks when the internet comes back and when the app is opened again', async () => {
    let network!: (state: { isConnected: boolean }) => void;
    let appState!: (state: string) => void;
    const remove = jest.fn();
    const stopNet = jest.fn();
    jest.mocked(NetInfo.addEventListener).mockImplementation((listener) => {
      network = listener as never;
      return stopNet;
    });
    const listen = jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      appState = listener as never;
      return { remove } as never;
    });

    const stop = watchForUpdates();
    network({ isConnected: true });
    expect(check).not.toHaveBeenCalled();
    network({ isConnected: false });
    network({ isConnected: true });
    await settle();
    expect(check).toHaveBeenCalledTimes(1);

    appState('active');
    await settle();
    expect(check).toHaveBeenCalledTimes(2);

    stop();
    expect(stopNet).toHaveBeenCalled();
    expect(remove).toHaveBeenCalled();
    listen.mockRestore();
  });
});
