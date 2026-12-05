import { fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { env } from '../config/env';
import { tokenStore, type Tokens } from '../services/secureStorage';
import { sessionActions } from '../store/session';

const plain = () => fetchBaseQuery({ baseUrl: env.apiUrl, timeout: 15_000 });

const authorised = () =>
  fetchBaseQuery({
    baseUrl: env.apiUrl,
    timeout: 15_000,
    prepareHeaders: async (headers) => {
      const tokens = await tokenStore.get();
      if (tokens) headers.set('authorization', `Bearer ${tokens.accessToken}`);
      return headers;
    },
  });

let refreshing: Promise<'ok' | 'expired' | 'offline'> | null = null;

export const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extra) => {
  let result = await authorised()(args, api, extra);
  if (result.error?.status !== 401) return result;
  const url = typeof args === 'string' ? args : args.url;
  if (url.startsWith('/auth/login') || url.startsWith('/auth/register')) return result;

  // Refresh tokens are single use, so concurrent 401s must share one refresh.
  refreshing ??= (async () => {
    const tokens = await tokenStore.get();
    if (!tokens) return 'expired' as const;
    const response = await plain()(
      { url: '/auth/refresh', method: 'POST', body: { refreshToken: tokens.refreshToken } },
      api,
      extra,
    );
    if (response.data) {
      await tokenStore.set(response.data as Tokens);
      return 'ok' as const;
    }
    return response.error?.status === 401 ? ('expired' as const) : ('offline' as const);
  })().finally(() => {
    refreshing = null;
  });

  const outcome = await refreshing;
  if (outcome === 'ok') return authorised()(args, api, extra);
  if (outcome === 'expired') {
    await tokenStore.clear();
    api.dispatch(sessionActions.signedOut());
    return result;
  }
  // Could not reach the server: keep the session and report a network failure.
  result = { error: { status: 'FETCH_ERROR', error: 'offline' } };
  return result;
};

export function errorMessage(error: unknown): string | null {
  const data = (error as { data?: { message?: string | string[] } } | undefined)?.data;
  const message = data?.message;
  return Array.isArray(message) ? message.join('\n') : (message ?? null);
}
