import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import type { MediaStream } from 'react-native-webrtc';
import { api } from '../../../shared/api/api';
import { errorMessage } from '../../../shared/api/baseQuery';
import type { Facing, LiveEndReason, LiveKind, LiveUpdate } from '../../../shared/api/types';
import { createLink, webrtc, type Link } from '../../../shared/live/peer';
import { watchSession } from '../../../shared/live/watch';

export type ViewEnd = LiveEndReason | 'connection';

export interface Viewing {
  phase: 'idle' | 'asking' | 'waiting' | 'connecting' | 'live' | 'ended';
  kind: LiveKind | null;
  facing: Facing;
  streamUrl: string | null;
  hasAudio: boolean;
  childOnline: boolean;
  audioOn: boolean;
  micReady: boolean;
  micOn: boolean;
  hasVideoFrame: boolean;
  ended: ViewEnd | null;
  failure: string | null;
}

const IDLE: Viewing = {
  phase: 'idle',
  kind: null,
  facing: 'front',
  streamUrl: null,
  hasAudio: false,
  childOnline: true,
  audioOn: false,
  micReady: false,
  micOn: false,
  hasVideoFrame: false,
  ended: null,
  failure: null,
};
const MEDIA_TIMEOUT_MS = 45_000;

const KNOWN_ERRORS: Record<string, string> = {
  'A live viewing of this child is already open': 'errors.alreadyOpen',
  'Live viewing needs an Android child phone': 'errors.androidOnly',
  'Sign in from a phone to view live': 'errors.phoneRequired',
};

function describeError(error: unknown, fallback: string, translate?: (key: string) => string): string {
  const apiMessage = errorMessage(error);
  if (apiMessage) {
    const key = KNOWN_ERRORS[apiMessage];
    return key && translate ? translate(key) : apiMessage;
  }
  if (error instanceof Error && error.message) return error.message;
  const rtk = error as { status?: number | string; error?: string } | undefined;
  if (rtk?.status !== undefined) {
    return rtk.error ? `${rtk.status}: ${rtk.error}` : `HTTP ${rtk.status}`;
  }
  return fallback;
}

export function useLiveView() {
  const { t } = useTranslation('liveView');
  const { id: childId = '' } = useLocalSearchParams<{ id?: string }>();
  const [startLive] = api.useStartLiveMutation();
  const [endLive] = api.useEndLiveMutation();
  const [switchCamera] = api.useSwitchLiveCameraMutation();
  const [sendSignal] = api.useSendLiveSignalMutation();
  const [reportLiveDiagnostics] = api.useReportLiveDiagnosticsMutation();
  const [viewing, setViewing] = useState(IDLE);
  const remoteStream = useRef<MediaStream | null>(null);
  const parentAudio = useRef<MediaStream | null>(null);
  const open = useRef<{
    run: number;
    id: string | null;
    link: Link | null;
    stop: (() => void) | null;
    mediaTimer: ReturnType<typeof setTimeout> | null;
    videoFrameReceived: boolean;
    audioTrackReceived: boolean;
  }>({ run: 0, id: null, link: null, stop: null, mediaTimer: null, videoFrameReceived: false, audioTrackReceived: false });

  /** Drops the media at once and, when asked, tells the server. */
  const release = useCallback(
    (tellServer: boolean) => {
      const current = open.current;
      current.run += 1;
      if (current.mediaTimer) clearTimeout(current.mediaTimer);
      current.mediaTimer = null;
      current.videoFrameReceived = false;
      current.audioTrackReceived = false;
      current.stop?.();
      current.link?.close();
      remoteStream.current = null;
      parentAudio.current?.getTracks().forEach((track) => track.stop());
      parentAudio.current?.release();
      parentAudio.current = null;
      if (tellServer && current.id) void endLive(current.id);
      current.id = current.link = current.stop = null;
    },
    [endLive],
  );

  const finish = useCallback(
    (ended: ViewEnd, tellServer = false, failure: string | null = null) => {
      release(tellServer);
      setViewing((v) => ({ ...v, phase: 'ended', ended, failure, streamUrl: null }));
    },
    [release],
  );

  // Leaving the page, or the app, ends the viewing: nothing is watched unattended.
  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => state === 'background' && open.current.id && finish('parent', true));
    return () => {
      appState.remove();
      release(true);
    };
  }, [finish, release]);

  const start = async (kind: LiveKind) => {
    release(true);
    const run = open.current.run;
    const stale = () => run !== open.current.run;
    let sessionId: string | null = null;
    setViewing({ ...IDLE, phase: 'asking', kind });
    try {
      const session = await startLive({ childId, kind }).unwrap();
      if (stale()) return void endLive(session.id);
      sessionId = session.id;
      open.current.id = session.id;
      const failed = (reason?: unknown) => {
        if (stale()) return;
        const detail = reason ? describeError(reason, '') : '';
        finish('connection', true, detail || null);
      };
      const waitForMedia = () => {
        if (open.current.mediaTimer) return;
        open.current.mediaTimer = setTimeout(() => failed(new Error(t('noMedia'))), MEDIA_TIMEOUT_MS);
      };
      const reportDiagnostics = (report: Parameters<typeof reportLiveDiagnostics>[0]['report']) => {
        void reportLiveDiagnostics({ id: session.id, report }).unwrap().catch((error) => {
          console.warn('Unable to report live WebRTC diagnostics', error);
        });
      };
      const clearMediaTimer = () => {
        if (open.current.mediaTimer) clearTimeout(open.current.mediaTimer);
        open.current.mediaTimer = null;
      };
      const link = createLink({
        iceServers: session.iceServers,
        send: (signal) => sendSignal({ id: session.id, signal }).unwrap(),
        onDiagnostics: reportDiagnostics,
        answerAudio: kind === 'CAMERA'
          ? async () => {
              let stream: MediaStream;
              try {
                stream = await webrtc().mediaDevices.getUserMedia({ audio: true, video: false });
              } catch (error) {
                throw new Error(`${t('microphonePermission')} ${describeError(error, t('failed'))}`);
              }
              if (!stream.getAudioTracks().length) {
                stream.release();
                throw new Error(t('microphonePermission'));
              }
              parentAudio.current = stream;
              setViewing((v) => ({ ...v, micReady: true, micOn: true }));
              return stream;
            }
          : undefined,
        onTrack: (stream, track, active) => {
          if (stale()) return;
          remoteStream.current = stream;
          const hasAudio = stream.getAudioTracks().length > 0;
          setViewing((v) => {
            let phase = v.phase;
            if (track.kind === 'video' && !active && phase === 'live') phase = 'connecting';
            if (track.kind === 'video' && active && v.hasVideoFrame) phase = 'live';
            if (kind === 'MICROPHONE' && track.kind === 'audio') phase = active ? 'live' : 'connecting';
            return {
              ...v,
              phase,
              streamUrl: stream.toURL(),
              hasAudio,
              audioOn: hasAudio && stream.getAudioTracks().some((audioTrack) => audioTrack.enabled),
            };
          });
          if (kind === 'MICROPHONE' && track.kind === 'audio' && active) {
            open.current.audioTrackReceived = true;
            clearMediaTimer();
          } else if (kind === 'MICROPHONE' && track.kind === 'audio' && !active) {
            waitForMedia();
          } else if (track.kind === 'video' && !active) {
            waitForMedia();
          } else if (track.kind === 'video' && active && open.current.videoFrameReceived) {
            clearMediaTimer();
          }
        },
        onState: (state) => {
          if (stale()) return;
          if (state === 'failed') {
            waitForMedia();
            setViewing((v) => ({ ...v, failure: t('errors.iceFailed') }));
          }
          if (state === 'disconnected') {
            setViewing((v) => (v.phase === 'live' ? { ...v, phase: 'connecting' } : v));
            waitForMedia();
          }
          if (state === 'connected') {
            const received = kind === 'MICROPHONE' ? open.current.audioTrackReceived : open.current.videoFrameReceived;
            if (received) clearMediaTimer();
            else waitForMedia();
            setViewing((v) => (received ? { ...v, phase: 'live' } : v.phase === 'live' ? v : { ...v, phase: 'connecting' }));
          }
        },
        onIceState: (state) => {
          if (stale()) return;
          if (state === 'failed' || state === 'disconnected') {
            waitForMedia();
            if (state === 'failed' && open.current.link) {
              void open.current.link.restartIce().catch((error) => {
                if (!stale()) finish('connection', true, describeError(error, t('errors.iceFailed'), t));
              });
            }
          }
        },
        onError: failed,
      });
      open.current.link = link;
      const follow = (update: LiveUpdate) => {
        if (stale()) return;
        if (update.status === 'ENDED') return finish(update.reason ?? 'lost');
        if (update.status === 'ACTIVE') {
          setViewing((v) => (v.phase === 'waiting' || v.phase === 'asking' ? { ...v, phase: 'connecting' } : v));
          if (!open.current.videoFrameReceived && !open.current.audioTrackReceived) waitForMedia();
          void link.receive(update.signals);
        }
      };
      const watch = watchSession(session.id, follow, () => !stale() && finish('lost', true));
      Object.assign(open.current, { id: session.id, link, stop: watch.stop, videoFrameReceived: false, audioTrackReceived: false });
      setViewing((v) => ({ ...v, phase: 'waiting', childOnline: session.childOnline }));
    } catch (error) {
      if (!stale()) {
        if (sessionId) finish('connection', true, describeError(error, t('failed'), t));
        else setViewing({ ...IDLE, failure: describeError(error, t('failed'), t) });
      }
    }
  };

  const turn = async () => {
    const { id } = open.current;
    if (!id) return;
    const facing: Facing = viewing.facing === 'front' ? 'back' : 'front';
    try {
      await switchCamera({ id, facing }).unwrap();
      setViewing((v) => ({ ...v, facing, failure: null }));
    } catch (error) {
      setViewing((v) => ({ ...v, failure: describeError(error, t('failed'), t) }));
    }
  };

  const onVideoFrame = useCallback(() => {
    if (!open.current.id) return;
    if (open.current.mediaTimer) clearTimeout(open.current.mediaTimer);
    open.current.mediaTimer = null;
    open.current.videoFrameReceived = true;
    setViewing((v) => ({ ...v, hasVideoFrame: true, phase: 'live' }));
  }, []);

  return {
    ...viewing,
    busy: viewing.phase !== 'idle' && viewing.phase !== 'ended',
    start,
    turn,
    toggleAudio: () => {
      const stream = remoteStream.current;
      if (!stream) return;
      const next = !viewing.audioOn;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = next;
      });
      setViewing((v) => ({ ...v, audioOn: next }));
    },
    toggleMic: () => {
      const stream = parentAudio.current;
      if (!stream) return;
      const next = !viewing.micOn;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = next;
      });
      setViewing((v) => ({ ...v, micOn: next }));
    },
    onVideoFrame,
    stop: () => finish('parent', true),
  };
}

export type LiveViewModel = ReturnType<typeof useLiveView>;
