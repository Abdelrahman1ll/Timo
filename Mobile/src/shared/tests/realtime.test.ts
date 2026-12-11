import * as Notifications from 'expo-notifications';
import { AppState, PermissionsAndroid, Platform, type AppStateStatus } from 'react-native';
import { io } from 'socket.io-client';
import { wellbeing } from '../../../modules/timo-wellbeing';
import { api } from '../api/api';
import { allowSharing, checkRequest, currentShare, sharing, stopSharing } from '../live/childShare';
import { createLink, webrtc } from '../live/peer';
import { UNCONFIRMED_MS, watchSession } from '../live/watch';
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
const permissionResults = (status: (typeof PermissionsAndroid.RESULTS)[keyof typeof PermissionsAndroid.RESULTS]) =>
  Object.fromEntries(Object.values(PermissionsAndroid.PERMISSIONS).map((permission) => [permission, status])) as Awaited<
    ReturnType<typeof PermissionsAndroid.requestMultiple>
  >;

describe('realtime', () => {
  let socket: ReturnType<typeof fakeSocket>;
  let changeAppState: (state: AppStateStatus) => void;
  let stop: () => void;

  beforeEach(() => {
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
    jest.clearAllTimers();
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
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(send).toHaveBeenCalledWith({ token: 'fresh' });
  });

  it('syncs on connect', () => {
    signIn();
    socket.handlers.connect();
    expect(runSync).toHaveBeenCalledTimes(1);
  });

  it('retries a refused connection after refreshing, backing off', () => {
    jest.useFakeTimers();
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
    jest.useFakeTimers();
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

describe('live viewing', () => {
  const session = { id: 's1', kind: 'CAMERA', facing: 'front', status: 'REQUESTED', reason: null, childId: 'c1', childName: 'Omar', parentName: 'Mona' };
  const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  const calls = () => jest.mocked(global.fetch).mock.calls.map(([request]) => new URL((request as Request).url).pathname.replace('/api/v1/monitoring/', ''));
  const serve = () =>
    jest.mocked(global.fetch).mockReset().mockImplementation(async (request) => {
      const url = (request as Request).url;
      if (url.endsWith('/pending')) return reply({ session });
      // Non-empty, and frozen by RTK Query on arrival, as in the app.
      if (url.endsWith('/accept')) return reply({ ...session, status: 'ACTIVE', iceServers: [{ urls: 'stun:stun.test:3478' }] });
      return reply({ ...session, status: 'ACTIVE', signals: [] });
    });

  // The test preset defines `currentState` as a mock function, so it is overwritten and put back.
  const originalState = AppState.currentState;
  const appIs = (state: AppStateStatus) => void (AppState.currentState = state);
  afterEach(() => void (AppState.currentState = originalState));

  beforeEach(async () => {
    await tokenStore.set({ accessToken: 'a', refreshToken: 'r' });
    const user = { id: 'c1', role: 'CHILD' } as Parameters<typeof sessionActions.signedIn>[0]['user'];
    store.dispatch(sessionActions.signedIn({ user, deviceId: 'd1' }));
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');
    jest.spyOn(PermissionsAndroid, 'requestMultiple').mockResolvedValue(permissionResults(PermissionsAndroid.RESULTS.GRANTED));
    jest.mocked(webrtc().mediaDevices.getUserMedia).mockClear();
    serve();
  });
  afterEach(async () => {
    await stopSharing();
    store.dispatch(api.util.resetApiState());
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('waits for the child to allow before capturing and sending media', async () => {
    await checkRequest();
    expect(currentShare().phase).toBe('requested');
    expect(sharing()).toBe(false);
    expect(webrtc().mediaDevices.getUserMedia).not.toHaveBeenCalled();
    expect(calls()).not.toContain('sessions/s1/accept');

    await allowSharing();
    expect(currentShare().phase).toBe('establishing_media');
    expect(sharing()).toBe(true);

    // The server nudges while the phones are still connecting: that must not end the viewing.
    jest.mocked(global.fetch).mockImplementationOnce(async () => reply({ session: { ...session, status: 'ACTIVE' } }));
    await checkRequest();
    expect(calls()).not.toContain('sessions/s1/end');
    expect(currentShare().phase).toBe('establishing_media');

    const peer = (webrtc().RTCPeerConnection as unknown as {
      last: { iceConnectionState: string; listeners: Record<string, () => void>; addTransceiver: jest.Mock; close: jest.Mock };
    }).last;
    peer.iceConnectionState = 'connected';
    peer.listeners.iceconnectionstatechange();
    expect(currentShare().phase).toBe('sharing');
    expect(peer.addTransceiver).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ direction: 'sendonly' }));
    expect(calls()).toContain('sessions/s1/signals');
    await stopSharing();
    expect(peer.close).toHaveBeenCalled();
    expect(calls()).toContain('sessions/s1/end');
  });

  it('carries out what the child tapped over another app, once Timo is on screen', async () => {
    const take = jest.spyOn(wellbeing, 'takeLiveAnswer').mockResolvedValue('allow');
    appIs('background');
    await checkRequest();
    expect(take).not.toHaveBeenCalled();
    expect(currentShare().phase).toBe('requested');

    appIs('active');
    await checkRequest();
    expect(take).toHaveBeenCalledWith('s1');
    expect(currentShare().phase).toBe('establishing_media');
    take.mockRestore();
  });

  it('declines when the child tapped Decline over another app', async () => {
    const take = jest.spyOn(wellbeing, 'takeLiveAnswer').mockResolvedValue('decline');
    appIs('active');
    await checkRequest();
    expect(calls()).toContain('sessions/s1/decline');
    expect(currentShare().phase).toBe('idle');
    expect(webrtc().mediaDevices.getUserMedia).not.toHaveBeenCalled();
    take.mockRestore();
  });

  it('shares nothing when the child refuses camera permission', async () => {
    const denied = permissionResults(PermissionsAndroid.RESULTS.DENIED);
    denied[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] = PermissionsAndroid.RESULTS.GRANTED;
    jest.spyOn(PermissionsAndroid, 'requestMultiple').mockResolvedValue(denied);
    await checkRequest();
    await allowSharing();
    expect(currentShare()).toMatchObject({ phase: 'idle', problem: 'cameraPermission' });
    expect(webrtc().mediaDevices.getUserMedia).not.toHaveBeenCalled();
    expect(calls()).toContain('sessions/s1/decline');
  });

  it('leaves the camera permission prompt to iOS after the child allows', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const ask = jest.spyOn(PermissionsAndroid, 'request').mockClear();
    await checkRequest();
    expect(currentShare().phase).toBe('requested');
    await allowSharing();
    expect(ask).not.toHaveBeenCalled();
    expect(webrtc().mediaDevices.getUserMedia).toHaveBeenCalled();
    expect(currentShare().phase).toBe('establishing_media');
  });

  it('shares nothing when iOS refuses the camera', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    jest.mocked(webrtc().mediaDevices.getUserMedia).mockRejectedValueOnce(new Error('denied'));
    await checkRequest();
    await allowSharing();
    expect(currentShare()).toMatchObject({ phase: 'idle', problem: 'cameraPermission' });
    expect(calls()).toContain('sessions/s1/end');
  });

  it('answers an offer receive-only', async () => {
    const sent: unknown[] = [];
    const link = createLink({ iceServers: [], send: async (signal) => void sent.push(signal), onError: jest.fn() });
    await link.receive([{ type: 'candidate', candidate: { candidate: 'c' } }, { type: 'offer', sdp: 'o' }]);
    const peer = (webrtc().RTCPeerConnection as unknown as { last: { transceivers: { direction: string }[]; addIceCandidate: jest.Mock } }).last;
    expect(peer.transceivers[0].direction).toBe('recvonly');
    expect(peer.addIceCandidate).toHaveBeenCalledTimes(1);
    expect(sent).toEqual([{ type: 'answer', sdp: 'a' }]);
    link.close();
  });

  it('gives up a viewing it can no longer confirm', async () => {
    jest.useFakeTimers();
    const gone = jest.fn();
    jest.mocked(global.fetch).mockReset().mockImplementation(async () => {
      throw new TypeError('Network request failed');
    });
    const watch = watchSession('s1', jest.fn(), gone);
    jest.setSystemTime(Date.now() + UNCONFIRMED_MS + 1);
    watch.poke();
    expect(gone).toHaveBeenCalled();
  });
});
