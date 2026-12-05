import { api } from '../api/api';
import { errorMessage } from '../api/baseQuery';
import { dataActions } from '../store/data';
import type { AppDispatch, RootState } from '../store/store';
import { toRequest } from './requests';

let running: Promise<boolean> | null = null;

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

        const request = toRequest(entry.op);
        const result = await dispatch(api.endpoints.send.initiate(request));
        if (!('error' in result) || !result.error) {
          dispatch(dataActions.accepted(entry.key));
          continue;
        }
        const status = (result.error as { status?: number | string }).status;
        if (typeof status !== 'number' || status >= 500 || status === 401 || status === 429) return false;
        if (status === 404 && request.method === 'DELETE') {
          dispatch(dataActions.accepted(entry.key));
          continue;
        }
        dispatch(dataActions.rejected({ key: entry.key, message: errorMessage(result.error) ?? `HTTP ${status}` }));
      }
    })().finally(() => {
      running = null;
    });
    return running;
  };
}
