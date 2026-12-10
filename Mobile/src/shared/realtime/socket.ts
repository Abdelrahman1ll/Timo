import { AppState } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import { api } from '../api/api';
import { env } from '../config/env';
import { sharing } from '../live/childShare';
import { liveNudge } from '../live/watch';
import { tokenStore } from '../services/secureStorage';
import { presentNow } from '../notifications/scheduler';
import { runSync } from '../services/sync';
import { store } from '../store/store';

export interface ServerMessage {
  title: string;
  body: string;
  data?: { type?: string; version?: string; key?: string; speechText?: string };
}

/** News about a child's phone, for the parent. */
const CHILD_ALERTS = ['DEVICE_OFFLINE', 'DEVICE_ONLINE', 'DEVICE_UNREACHABLE', 'DEVICE_PROTECTION', 'PHONE_LIMIT_REACHED'];

const FIRST_RETRY_MS = 2_000;
const LAST_RETRY_MS = 60_000;

export async function handleMessage({ title, body, data }: ServerMessage) {
  if (data?.type === 'FAMILY') return void store.dispatch(api.util.invalidateTags(['Family']));
  if (data?.type === 'LIVE') return liveNudge();
  store.dispatch(api.util.invalidateTags(['Notifications']));
  const { type, key, speechText } = data ?? {};
  const show = () =>
    presentNow(key!, { title, body, data: { type: type!, ...(speechText ? { speechText } : {}) } }, 'reminders');
  if (key && type && (type === 'FAMILY_TASK' || CHILD_ALERTS.includes(type))) {
    store.dispatch(api.util.invalidateTags(['Family']));
    return show();
  }
  // A parent's change to the child's tasks is announced, then fetched.
  if (type === 'SYNC' && key && title) await show();
  // An alarm is shown by the sync that fetches it, so it rings once however it arrived.
  if (data?.type !== 'SYNC' && data?.type !== 'ANNOUNCEMENT' && data?.type !== 'ALARM') return;
  await runSync();
  // A pull that was already running may have started before this change.
  if (Number(data.version) > store.getState().data.version) await runSync();
}

/**
 * Keeps a Socket.IO connection open while signed in and on screen, so the server's
 * messages arrive at once. Push and background sync cover the rest of the time.
 */
export function startRealtime(): () => void {
  let socket: Socket | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let delay = FIRST_RETRY_MS;

  const close = () => {
    clearTimeout(retry);
    socket?.removeAllListeners();
    socket?.disconnect();
    socket = null;
  };

  const open = () => {
    const created = io(env.apiUrl.replace(/\/api\/v1$/, ''), {
      transports: ['websocket'],
      // Read on every attempt, so a reconnect carries the refreshed token.
      auth: (send) => void tokenStore.get().then((tokens) => send({ token: tokens?.accessToken })),
    });
    // Socket.IO retries a lost network itself, but not a connection the server refused or closed.
    const recover = () => {
      if (created.active) return;
      clearTimeout(retry);
      retry = setTimeout(() => created.connect(), delay);
      delay = Math.min(delay * 2, LAST_RETRY_MS);
      // An authenticated request refreshes an expired token, or signs out an ended session.
      void runSync();
    };
    created.on('connect', () => {
      delay = FIRST_RETRY_MS;
      // Anything sent while disconnected is picked up here.
      void runSync();
    });
    created.on('message', (message: ServerMessage) => void handleMessage(message));
    created.on('connect_error', recover);
    created.on('disconnect', recover);
    return created;
  };

  const update = (appState = AppState.currentState) => {
    // A child who is sharing stays connected while using other apps, to hear that it ended.
    const wanted = store.getState().session.status === 'signedIn' && (appState !== 'background' || sharing());
    if (!wanted) close();
    else socket ??= open();
  };

  let status = store.getState().session.status;
  const unsubscribe = store.subscribe(() => {
    const next = store.getState().session.status;
    if (next === status) return;
    status = next;
    update();
  });
  const appState = AppState.addEventListener('change', update);
  update();
  return () => {
    unsubscribe();
    appState.remove();
    close();
  };
}
