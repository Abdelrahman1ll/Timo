import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import type { MediaStream } from 'react-native-webrtc';
import { api } from '../../../shared/api/api';
import { errorMessage } from '../../../shared/api/baseQuery';
import type { Facing, LiveEndReason, LiveKind, LiveUpdate } from '../../../shared/api/types';
import { createLink, type Link } from '../../../shared/live/peer';
import { watchSession } from '../../../shared/live/watch';

export type ViewEnd = LiveEndReason | 'connection';

export interface Viewing {
  phase: 'idle' | 'asking' | 'waiting' | 'connecting' | 'live' | 'ended';
  kind: LiveKind | null;
  facing: Facing;
  streamUrl: string | null;
  childOnline: boolean;
  audioOn: boolean;
  ended: ViewEnd | null;
  failure: string | null;
}

const IDLE: Viewing = { phase: 'idle', kind: null, facing: 'front', streamUrl: null, childOnline: true, audioOn: true, ended: null, failure: null };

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
  const [viewing, setViewing] = useState(IDLE);
  const remoteStream = useRef<MediaStream | null>(null);
  const open = useRef<{ run: number; id: string | null; link: Link | null; stop: (() => void) | null }>({ run: 0, id: null, link: null, stop: null });

  /** Drops the media at once and, when asked, tells the server. */
  const release = useCallback(
    (tellServer: boolean) => {
      const current = open.current;
      current.run += 1;
      current.stop?.();
      current.link?.close();
      remoteStream.current = null;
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
    setViewing({ ...IDLE, phase: 'asking', kind });
    try {
      const session = await startLive({ childId, kind }).unwrap();
      if (stale()) return void endLive(session.id);
      const failed = (reason?: unknown) => {
        if (stale()) return;
        const detail = reason ? describeError(reason, '') : '';
        finish('connection', true, detail || null);
      };
      const link = createLink({
        iceServers: session.iceServers,
        send: (signal) => sendSignal({ id: session.id, signal }).unwrap(),
        onStream: (stream) => {
          if (stale()) return;
          remoteStream.current = stream;
          setViewing((v) => ({ ...v, streamUrl: stream.toURL(), audioOn: stream.getAudioTracks().some((track) => track.enabled) }));
        },
        onState: (state) => {
          if (state === 'failed') failed();
          if (state === 'connected' && !stale()) setViewing((v) => ({ ...v, phase: 'live' }));
        },
        onError: failed,
      });
      const follow = (update: LiveUpdate) => {
        if (stale()) return;
        if (update.status === 'ENDED') return finish(update.reason ?? 'lost');
        if (update.status === 'ACTIVE') {
          setViewing((v) => (v.phase === 'waiting' ? { ...v, phase: 'connecting' } : v));
          void link.receive(update.signals);
        }
      };
      const watch = watchSession(session.id, follow, () => !stale() && finish('lost', true));
      Object.assign(open.current, { id: session.id, link, stop: watch.stop });
      setViewing((v) => ({ ...v, phase: 'waiting', childOnline: session.childOnline }));
    } catch (error) {
      if (!stale()) setViewing({ ...IDLE, failure: describeError(error, t('failed'), t) });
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
    stop: () => finish('parent', true),
  };
}

export type LiveViewModel = ReturnType<typeof useLiveView>;
