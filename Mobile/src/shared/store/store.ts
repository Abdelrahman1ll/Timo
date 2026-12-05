import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { api } from '../api/api';
import { localStore } from '../services/secureStorage';
import { dataActions, dataReducer, initialData, type DataState } from './data';
import { sessionActions, sessionReducer, type SessionState } from './session';

const reducer = combineReducers({ session: sessionReducer, data: dataReducer, [api.reducerPath]: api.reducer });

export function makeStore(preloaded?: Partial<ReturnType<typeof reducer>>) {
  return configureStore({
    reducer,
    preloadedState: preloaded,
    // Dev-only invariant checks are too slow for the cached snapshot.
    middleware: (defaults) => defaults({ immutableCheck: false, serializableCheck: false }).concat(api.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<typeof reducer>;
export type AppDispatch = AppStore['dispatch'];

export const store = makeStore();
setupListeners(store.dispatch);

type PersistedSession = Pick<SessionState, 'user' | 'deviceId' | 'onboarded'>;

let restoring: Promise<void> | null = null;

/** Loads cached state once, then mirrors every change back to disk. Safe to call from background tasks. */
export function restoreStore(): Promise<void> {
  restoring ??= (async () => {
    const [data, session] = await Promise.all([
      localStore.read<DataState>('data'),
      localStore.read<PersistedSession>('session'),
    ]);
    if (data) store.dispatch(dataActions.hydrated({ ...initialData, ...data }));
    store.dispatch(sessionActions.restored(session ?? { user: null, deviceId: null, onboarded: false }));

    let last = store.getState();
    store.subscribe(() => {
      const next = store.getState();
      if (next.data !== last.data) void localStore.write('data', next.data);
      if (next.session !== last.session) {
        const { user, deviceId, onboarded } = next.session;
        void localStore.write('session', { user, deviceId, onboarded });
      }
      last = next;
    });
  })();
  return restoring;
}
