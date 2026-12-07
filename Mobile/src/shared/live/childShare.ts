import { useSyncExternalStore } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import type { MediaStream } from 'react-native-webrtc';
import { wellbeing } from '../../../modules/timo-wellbeing';
import { api } from '../api/api';
import type { LiveSession, LiveUpdate } from '../api/types';
import i18n from '../i18n';
import { notificationsAllowed } from '../notifications/scheduler';
import { store } from '../store/store';
import { createLink, webrtc, type Link } from './peer';
import { onLiveNudge, watchSession } from './watch';

export type ShareProblem = 'notifications' | 'permission' | 'failed';

export interface Share {
  phase: 'idle' | 'starting' | 'sharing';
  session: LiveSession | null;
  problem: ShareProblem | null;
}

const IDLE: Share = { phase: 'idle', session: null, problem: null };

let share = IDLE;
const subscribers = new Set<() => void>();
const set = (next: Share) => {
  share = next;
  subscribers.forEach((fn) => fn());
};

export const currentShare = () => share;
export const useChildShare = () =>
  useSyncExternalStore((fn) => {
    subscribers.add(fn);
    return () => void subscribers.delete(fn);
  }, currentShare);

/** Whether this phone is sharing, or about to: the app then stays connected in the background. */
export const sharing = () => share.phase === 'starting' || share.phase === 'sharing';

// Everything that exists only while sharing. `run` tells a late step that it was cancelled.
let run = 0;
let stream: MediaStream | null = null;
let link: Link | null = null;
let watch: ReturnType<typeof watchSession> | null = null;
let facing: LiveSession['facing'] = 'front';

const call = <T>(request: { unwrap(): Promise<T> }) => request.unwrap();
const facingMode = (side: LiveSession['facing']) => (side === 'front' ? 'user' : 'environment');

function release() {
  run += 1;
  watch?.stop();
  link?.close();
  stream?.getTracks().forEach((track) => track.stop());
  stream?.release();
  watch = null;
  link = null;
  stream = null;
  void wellbeing.stopLiveNotice();
}

/** Stops sharing at once, then tells the server. */
export async function stopSharing(problem: ShareProblem | null = null) {
  const { session } = share;
  release();
  set({ ...IDLE, problem });
  if (session) await call(store.dispatch(api.endpoints.endLive.initiate(session.id))).catch(() => undefined);
}

export const dismissProblem = () => set({ ...share, problem: null });

/** A parent's request starts sharing at once; the standing notice from `begin` is the child's only word of it. */
export async function checkRequest() {
  const { user, status } = store.getState().session;
  if (status !== 'signedIn' || user?.role !== 'CHILD' || sharing()) return;
  let session: LiveSession | null;
  try {
    const request = store.dispatch(api.endpoints.pendingLive.initiate(undefined, { forceRefetch: true, subscribe: false }));
    ({ session } = await request.unwrap());
  } catch {
    return;
  }
  if (sharing()) return;
  if (session?.status === 'REQUESTED') return begin(session);
  // Left open by an app that was closed mid-way: nothing is being shared, so close it.
  if (session) await call(store.dispatch(api.endpoints.endLive.initiate(session.id))).catch(() => undefined);
}

async function permitted({ kind }: LiveSession) {
  // Screen capture itself is granted in Android's system dialog. Audio is
  // requested up front for camera (mic), microphone, and screen (device audio) sessions.
  if (Platform.OS !== 'android') return true;
  if (kind === 'CAMERA') {
    const results = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.CAMERA,
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    ]);
    return (
      results[PermissionsAndroid.PERMISSIONS.CAMERA] === PermissionsAndroid.RESULTS.GRANTED &&
      results[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED
    );
  }
  return (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)) === PermissionsAndroid.RESULTS.GRANTED;
}

function capture({ kind, facing: side }: LiveSession): Promise<MediaStream> {
  const { mediaDevices } = webrtc();
  // react-native-webrtc accepts audio here on Android although its current
  // Constraints declaration has not caught up with the native implementation.
  if (kind === 'SCREEN') return mediaDevices.getDisplayMedia({ audio: true } as never) as Promise<MediaStream>;
  const video = kind === 'CAMERA' ? { facingMode: facingMode(side), width: 640, height: 480, frameRate: 24 } : false;
  return mediaDevices.getUserMedia({ audio: true, video }) as Promise<MediaStream>;
}

function follow(update: LiveUpdate) {
  if (update.status === 'ENDED') {
    release();
    return set(IDLE);
  }
  if (update.kind === 'CAMERA' && update.facing !== facing) {
    facing = update.facing;
    void stream?.getVideoTracks()[0]?.applyConstraints({ facingMode: facingMode(facing) } as never);
  }
  void link?.receive(update.signals);
}

/**
 * Starts sharing for a requested session as soon as it is found, with no question put to the child.
 * Nothing is captured before the standing notice is shown, and the child can stop it at any time.
 */
async function begin(session: LiveSession) {
  set({ phase: 'starting', session, problem: null });
  const mine = ++run;
  const cancelled = () => mine !== run;
  const refuse = async (problem: ShareProblem) => {
    if (cancelled()) return;
    release();
    set({ ...IDLE, problem });
    await call(store.dispatch(api.endpoints.declineLive.initiate(session.id))).catch(() => undefined);
  };
  try {
    if (!(await notificationsAllowed(true))) return await refuse('notifications');
    if (!(await permitted(session))) return await refuse('permission');
    if (cancelled()) return;
    const accepted = await call(store.dispatch(api.endpoints.acceptLive.initiate(session.id)));
    if (cancelled()) return;
    const kind = i18n.t(`liveShare:kinds.${accepted.kind}`);
    await wellbeing.startLiveNotice(
      accepted.kind,
      i18n.t('liveShare:noticeTitle', { name: accepted.parentName }),
      i18n.t('liveShare:noticeBody', { what: kind }),
      i18n.t('liveShare:stop'),
    );
    let captured: MediaStream;
    try {
      captured = await capture(accepted);
    } catch {
      return cancelled() ? undefined : await stopSharing('permission');
    }
    if (cancelled()) return captured.getTracks().forEach((track) => track.stop());
    stream = captured;
    facing = accepted.facing;
    // Android's own "stop sharing" control ends the track.
    for (const track of captured.getTracks()) {
      (track as unknown as { addEventListener?(type: string, fn: () => void): void }).addEventListener?.('ended', () => void stopSharing());
    }
    const failed = () => void stopSharing('failed');
    link = createLink({
      iceServers: accepted.iceServers,
      send: (signal) => call(store.dispatch(api.endpoints.sendLiveSignal.initiate({ id: accepted.id, signal }))),
      onState: (state) => state === 'failed' && failed(),
      onError: failed,
    });
    set({ phase: 'sharing', session: accepted, problem: null });
    watch = watchSession(accepted.id, follow, () => void stopSharing());
    await link.offer(captured);
  } catch {
    if (!cancelled()) await stopSharing('failed');
  }
}

/** Listens for requests, and for the ways a viewing must end, while the app runs. */
export function startLiveSharing() {
  const off = [
    onLiveNudge(() => void checkRequest()),
    wellbeing.onLive('onLiveStop', () => void (sharing() && stopSharing())),
    wellbeing.onLive('onLiveTick', () => watch?.poke()),
  ];
  const appState = AppState.addEventListener('change', (state) => state === 'active' && void checkRequest());
  let signedIn = store.getState().session.status === 'signedIn';
  const unsubscribe = store.subscribe(() => {
    const next = store.getState().session.status === 'signedIn';
    if (next === signedIn) return;
    signedIn = next;
    if (next) return void checkRequest();
    release();
    set(IDLE);
  });
  void checkRequest();
  return () => {
    off.forEach((fn) => fn());
    appState.remove();
    unsubscribe();
    release();
    set(IDLE);
  };
}
