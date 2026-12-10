import { api } from '../api/api';
import { errorMessage } from '../api/baseQuery';
import { dataActions } from '../store/data';
import type { AppDispatch, RootState } from '../store/store';
import { toRequest } from './requests';

let running: Promise<boolean> | null = null;
const inFlight = new Set<string>();

export const isOutboxInFlight = (key: string) => inFlight.has(key);

/**
 * Sends queued changes in order. Stops at the first connectivity or server failure so
 * order is preserved; a change the server refuses is dropped and reported.
 * Resolves true when the queue is empty.
 */
export function flushOutbox() {
  return (dispatch: AppDispatch, getState: () => RootState): Promise<boolean> => {
    running ??= (async () => {
      for (;;) {
        const state = getState();
        const entry = state.data.outbox[0];
        if (!entry) return true;
        if (state.session.status !== 'signedIn') return false;
        if (entry.nextAttemptAt && entry.nextAttemptAt > Date.now()) return false;

        const request = toRequest(entry.op);
        inFlight.add(entry.key);
        try {
          const result = await dispatch(api.endpoints.send.initiate(request));
          if (!('error' in result) || !result.error) {
            dispatch(dataActions.accepted(entry.key));
            continue;
          }
          // Usage totals are sent again by the next sync. Keeping a failed upload
          // would hold back the person's own changes queued behind it.
          if (entry.op.type === 'usage.upload') {
            dispatch(dataActions.accepted(entry.key));
            continue;
          }
          const status = (result.error as { status?: number | string }).status;
          if (typeof status !== 'number' || status >= 500 || status === 401 || status === 429) {
            dispatch(dataActions.deferred({
              key: entry.key,
              message: errorMessage(result.error) ?? undefined,
              attempts: (entry.attempts ?? 0) + 1,
            }));
            return false;
          }
          if (status === 404 && request.method === 'DELETE') {
            dispatch(dataActions.accepted(entry.key));
            continue;
          }
          dispatch(dataActions.rejected({ key: entry.key, message: errorMessage(result.error) ?? `HTTP ${status}` }));
        } finally {
          inFlight.delete(entry.key);
        }
      }
    })().finally(() => {
      running = null;
    });
    return running;
  };
}
