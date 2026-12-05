import * as Notifications from 'expo-notifications';
import { AppState, type AppStateStatus } from 'react-native';
import { io } from 'socket.io-client';
import { handleMessage, startRealtime } from '../realtime/socket';
import { tokenStore } from '../services/secureStorage';
import { runSync } from '../services/sync';
import { sessionActions } from '../store/session';
import { store } from '../store/store';

jest.mock('socket.io-client', () => ({ io: jest.fn() }));
jest.mock('../services/sync', () => ({ runSync: jest.fn(async () => true) }));

type Handler = (payload?: unknown) => void;

function fakeSocket() {
  const handlers: Record<string, Handler> = {};
  return {
    handlers,
    active: true,
    on: jest.fn((event: string, handler: Handler) => void (handlers[event] = handler)),
    connect: jest.fn(),
    disconnect: jest.fn(),
    removeAllListeners: jest.fn(),
  };
}

const user = { id: 'u1', email: 'a@example.test' } as Parameters<typeof sessionActions.signedIn>[0]['user'];
const signIn = () => store.dispatch(sessionActions.signedIn({ user, deviceId: 'd1' }));

describe('realtime', () => {
  let socket: ReturnType<typeof fakeSocket>;
  let changeAppState: (state: AppStateStatus) => void;
  let stop: () => void;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    socket = fakeSocket();
    jest.mocked(io).mockReturnValue(socket as never);
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      changeAppState = listener;
      return { remove: jest.fn() };
    });
    store.dispatch(sessionActions.signedOut());
    stop = startRealtime();
  });

  afterEach(() => {
    stop();
    jest.useRealTimers();
  });

  it('connects to the server root only while signed in', () => {
    expect(io).not.toHaveBeenCalled();
    signIn();
    expect(io).toHaveBeenCalledWith('http://api.test', expect.objectContaining({ transports: ['websocket'] }));
    store.dispatch(sessionActions.signedOut());
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it('closes in the background and reopens in the foreground', () => {
    signIn();
    changeAppState('background');
    expect(socket.disconnect).toHaveBeenCalled();
    changeAppState('active');
    expect(io).toHaveBeenCalledTimes(2);
  });

  it('sends the current access token with each attempt', async () => {
    await tokenStore.set({ accessToken: 'fresh', refreshToken: 'r' });
    signIn();
    const { auth } = jest.mocked(io).mock.calls[0][1 as never] as unknown as { auth: (send: Handler) => void };
    const send = jest.fn();
    auth(send);
    await jest.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledWith({ token: 'fresh' });
  });

  it('syncs on connect', () => {
    signIn();
    socket.handlers.connect();
    expect(runSync).toHaveBeenCalledTimes(1);
  });

  it('retries a refused connection after refreshing, backing off', () => {
    signIn();
    socket.active = false;
    socket.handlers.connect_error();
    expect(runSync).toHaveBeenCalled();
    jest.advanceTimersByTime(2_000);
    expect(socket.connect).toHaveBeenCalledTimes(1);
    socket.handlers.disconnect();
    jest.advanceTimersByTime(2_000);
    expect(socket.connect).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(2_000);
    expect(socket.connect).toHaveBeenCalledTimes(2);
  });

  it('leaves network drops to Socket.IO', () => {
    signIn();
    socket.handlers.disconnect();
    jest.advanceTimersByTime(60_000);
    expect(socket.connect).not.toHaveBeenCalled();
  });

  it('pulls again when a sync message is newer than what arrived', async () => {
    await handleMessage({ title: '', body: '', data: { type: 'SYNC', version: String(store.getState().data.version + 1) } });
    expect(runSync).toHaveBeenCalledTimes(2);
  });

  it('does not sync for a family change, which only reloads the family pages', async () => {
    await handleMessage({ title: '', body: '', data: { type: 'FAMILY' } });
    expect(runSync).not.toHaveBeenCalled();
  });

  it('shows a parent that a task was finished', async () => {
    await handleMessage({ title: 'Task completed', body: 'Omar', data: { type: 'FAMILY_TASK', key: 'family-task:t1:2026-12-05' } });
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({ identifier: 'family-task:t1:2026-12-05' }));
  });

  it('syncs for an alarm, which then shows it', async () => {
    await handleMessage({ title: 'Dinner', body: 'now', data: { type: 'ALARM' } });
    expect(runSync).toHaveBeenCalledTimes(1);
  });

  it('does not sync for other messages', async () => {
    await handleMessage({ title: 'Task', body: 'now', data: { type: 'TASK' } });
    expect(runSync).not.toHaveBeenCalled();
  });
});
