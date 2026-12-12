import { useSyncExternalStore } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import type { MediaStream } from 'react-native-webrtc';
import { wellbeing } from '../../../modules/timo-wellbeing';
import { api } from '../api/api';
import type { LiveSession, LiveUpdate } from '../api/types';
import i18n from '../i18n';
import { notificationsAllowed } from '../notifications/scheduler';
import { store } from '../store/store';
import { createLink, webrtc, type Link } from './peer';
import { onLiveNudge, watchSession } from './watch';
import { classifyLiveError } from './errors';

export type ShareProblem = 'notifications' | 'permission' | 'cameraPermission' | 'screenPermission' | 'offline' | 'busy' | 'interrupted' | 'failed';

export interface Share {
  phase: 'idle' | 'validating' | 'requested' | 'requesting_permission' | 'starting' | 'connecting' | 'establishing_media' | 'sharing' | 'reconnecting' | 'interrupted' | 'stopping' | 'completed' | 'failed';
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

/**
 * Whether this phone is sharing, or on the way there: from the child's Allow until it stops,
 * including while connecting or reconnecting. The app then stays connected in the background.
 */
export const sharing = () => share.phase !== 'idle' && share.phase !== 'requested';

// Everything that exists only while sharing. `run` tells a late step that it was cancelled.
let run = 0;
let stream: MediaStream | null = null;
let link: Link | null = null;
let watch: ReturnType<typeof watchSession> | null = null;
let facing: LiveSession['facing'] = 'front';
let mediaTimer: ReturnType<typeof setTimeout> | null = null;

const call = <T>(request: { unwrap(): Promise<T> }) => request.unwrap();
const facingMode = (side: LiveSession['facing']) => (side === 'front' ? 'user' : 'environment');

function release() {
  run += 1;
  if (mediaTimer) clearTimeout(mediaTimer);
  mediaTimer = null;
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

/** A parent's request is only shown to the child; it never begins capture by itself. */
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
  if (session?.status === 'REQUESTED') {
    if (share.phase !== 'requested' || share.session?.id !== session.id) set({ phase: 'requested', session, problem: null });
    // Capture may only start with the app on screen, so an answer given outside it is acted on here.
    if (AppState.currentState !== 'active') return;
    const answer = await wellbeing.takeLiveAnswer(session.id);
    if (answer === 'allow') await allowSharing();
    else if (answer === 'decline') await declineSharing();
    return;
  }
  if (session) {
    // Never resume capture after an app restart; require the child to approve again.
    await call(store.dispatch(api.endpoints.endLive.initiate(session.id))).catch(() => undefined);
  } else if (share.phase === 'requested') {
    set(IDLE);
  }
}

async function permitted({ kind }: LiveSession) {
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
  if (kind === 'MICROPHONE') {
    return (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)) === PermissionsAndroid.RESULTS.GRANTED;
  }
  return true;
}

function capture({ kind, facing: side }: LiveSession): Promise<MediaStream> {
  const { mediaDevices } = webrtc();
  if (kind === 'SCREEN') return mediaDevices.getDisplayMedia({});
  const video = kind === 'CAMERA' ? { facingMode: facingMode(side), width: 640, height: 480, frameRate: 24 } : false;
  return mediaDevices.getUserMedia({ audio: true, video });
}

function follow(update: LiveUpdate) {
  if (update.status === 'ENDED') {
    release();
    return set(IDLE);
  }
  if (update.kind === 'CAMERA' && update.facing !== facing) {
    facing = update.facing;
    const videoTrack = stream?.getVideoTracks()[0];
    if (videoTrack) {
      void videoTrack.applyConstraints({ facingMode: facingMode(facing) }).catch(() => void stopSharing('failed'));
    }
  }
  void link?.receive(update.signals);
}

/**
 * Capture starts only after the child taps Allow. The standing notice is shown before
 * capture starts, and the child can stop it at any time.
 */
async function begin(session: LiveSession) {
  set({ phase: 'validating', session, problem: null });
  const mine = ++run;
  const cancelled = () => mine !== run;
  const refuse = async (problem: ShareProblem) => {
    if (cancelled()) return;
    release();
    set({ ...IDLE, problem });
    await call(store.dispatch(api.endpoints.declineLive.initiate(session.id))).catch(() => undefined);
  };
  try {
    const network = await NetInfo.fetch();
    if (!network.isConnected) return await refuse('offline');
    if (cancelled()) return;
    if (!(await notificationsAllowed(true))) return await refuse('notifications');
    if (cancelled()) return;
    set({ phase: 'requesting_permission', session, problem: null });
    if (!(await permitted(session))) return await refuse(session.kind === 'CAMERA' ? 'cameraPermission' : 'permission');
    if (cancelled()) return;
    set({ phase: 'starting', session, problem: null });
    const kind = i18n.t(`liveShare:kinds.${session.kind}`);
    await wellbeing.startLiveNotice(
      session.kind,
      i18n.t('liveShare:noticeTitle', { name: session.parentName }),
      i18n.t('liveShare:noticeBody', { what: kind }),
      i18n.t('liveShare:stop'),
    );
    if (cancelled()) {
      await wellbeing.stopLiveNotice();
      return;
    }
    let captured: MediaStream;
    try {
      captured = await capture(session);
    } catch (error) {
      if (cancelled()) {
        await wellbeing.stopLiveNotice();
        return;
      }
      const detail = classifyLiveError(error, session.kind);
      const problem: ShareProblem =
        detail.code === 'LIVE_CAMERA_PERMISSION_DENIED' ? 'cameraPermission'
          : detail.code === 'LIVE_SCREEN_PERMISSION_DENIED' ? 'screenPermission'
            : detail.code === 'LIVE_CAMERA_BUSY' ? 'busy'
              : detail.code === 'LIVE_CAPTURE_INTERRUPTED' ? 'interrupted'
                : 'permission';
      return await stopSharing(problem);
    }
    if (cancelled()) {
      captured.getTracks().forEach((track) => track.stop());
      await wellbeing.stopLiveNotice();
      return;
    }
    stream = captured;
    facing = session.facing;
    const accepted = await call(store.dispatch(api.endpoints.acceptLive.initiate(session.id)));
    if (cancelled()) return;
    set({ phase: 'connecting', session: accepted, problem: null });
    // Android's own "stop sharing" control ends the track.
    for (const track of captured.getTracks()) {
      (track as unknown as { addEventListener?(type: string, fn: () => void): void }).addEventListener?.('ended', () => void stopSharing('interrupted'));
    }
    const failed = () => void stopSharing('failed');
    let restartingIce = false;
    const reportDiagnostics = (report: Parameters<typeof api.endpoints.reportLiveDiagnostics.initiate>[0]['report']) => {
      void call(store.dispatch(api.endpoints.reportLiveDiagnostics.initiate({ id: accepted.id, report }))).catch((error) => {
        console.warn('Unable to report live WebRTC diagnostics', error);
      });
    };
    link = createLink({
      iceServers: accepted.iceServers,
      audioDirection: accepted.kind === 'CAMERA' ? 'sendrecv' : 'sendonly',
      send: (signal) => call(store.dispatch(api.endpoints.sendLiveSignal.initiate({ id: accepted.id, signal }))),
      onDiagnostics: reportDiagnostics,
      onIceState: (state) => {
        if (state === 'connected' || state === 'completed') {
          restartingIce = false;
          if (mediaTimer) clearTimeout(mediaTimer);
          mediaTimer = null;
          if (share.session?.id === accepted.id) set({ phase: 'sharing', session: accepted, problem: null });
        }
        if (state === 'disconnected') set({ phase: 'reconnecting', session: accepted, problem: null });
        if (state === 'failed') set({ phase: 'interrupted', session: accepted, problem: null });
        if (state !== 'failed' || restartingIce) return;
        restartingIce = true;
        void link?.restartIce().catch(failed);
      },
      onError: failed,
      ...(accepted.kind === 'SCREEN' && Platform.OS === 'android'
        ? {
            // Only while this share lasts: closing the connection ends the parent's touches.
            onInput: (message: string) => void wellbeing.remoteInput(message),
            canControl: async () => (await wellbeing.getCapabilities()).uninstallWatch,
          }
        : {}),
    });
    set({ phase: 'establishing_media', session: accepted, problem: null });
    watch = watchSession(accepted.id, follow, () => void stopSharing());
    mediaTimer = setTimeout(() => void stopSharing('failed'), 45_000);
    await link.offer(captured);
  } catch {
    if (!cancelled()) await stopSharing('failed');
  }
}

export async function allowSharing() {
  const { session, phase } = share;
  if (phase !== 'requested' || !session) return;
  await begin(session);
}

export async function declineSharing() {
  const { session, phase } = share;
  if (phase !== 'requested' || !session) return;
  try {
    await call(store.dispatch(api.endpoints.declineLive.initiate(session.id)));
    if (share.session?.id === session.id) set(IDLE);
  } catch {
    set({ ...share, problem: 'failed' });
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
  const network = NetInfo.addEventListener((state) => {
    if (!link || !share.session) return;
    if (state.isConnected === false) set({ phase: 'reconnecting', session: share.session, problem: null });
    else if (share.phase === 'reconnecting') void link.restartIce().catch(() => void stopSharing('interrupted'));
  });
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
    network();
    unsubscribe();
    release();
    set(IDLE);
  };
}
