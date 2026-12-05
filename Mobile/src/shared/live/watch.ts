import { api } from '../api/api';
import type { LiveUpdate } from '../api/types';
import { store } from '../store/store';

const listeners = new Set<() => void>();

/** The server says something about a live viewing changed. */
export const liveNudge = () => listeners.forEach((listener) => listener());

export function onLiveNudge(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const CONNECTING_MS = 2_000;
const STEADY_MS = 5_000;
/** Shorter than the server's own limit: a side that cannot confirm the viewing stops it. */
export const UNCONFIRMED_MS = 25_000;

const fetchUpdate = async (id: string, after: number) => {
  const request = store.dispatch(api.endpoints.liveSession.initiate({ id, after }, { forceRefetch: true, subscribe: false }));
  return request.unwrap();
};

/**
 * Follows a session until stopped. `poke` asks at once, for nudges and for the native tick
 * that replaces timers in the background. `onGone` fires when the session no longer exists
 * or cannot be confirmed.
 */
export function watchSession(id: string, onUpdate: (update: LiveUpdate) => unknown, onGone: () => void) {
  let after = 0;
  let confirmed = Date.now();
  let busy = false;
  let again = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    off();
  };
  const gone = () => {
    stop();
    onGone();
  };

  const poke = async (): Promise<void> => {
    if (stopped) return;
    if (Date.now() - confirmed > UNCONFIRMED_MS) return gone();
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    clearTimeout(timer);
    let delay = CONNECTING_MS;
    try {
      const update = await fetchUpdate(id, after);
      if (stopped) return;
      confirmed = Date.now();
      after = update.signals.at(-1)?.seq ?? after;
      if (update.status === 'ACTIVE' && after > 0 && !update.signals.length) delay = STEADY_MS;
      onUpdate(update);
    } catch (error) {
      const status = (error as { status?: unknown }).status;
      if (!stopped && (status === 401 || status === 403 || status === 404)) return gone();
    } finally {
      busy = false;
    }
    if (stopped) return;
    if (again) {
      again = false;
      return poke();
    }
    timer = setTimeout(() => void poke(), delay);
  };

  const off = onLiveNudge(() => void poke());
  timer = setTimeout(() => void poke(), 0);
  return { poke: () => void poke(), stop };
}
