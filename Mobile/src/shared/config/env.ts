import Constants from 'expo-constants';

/**
 * The API address comes from the environment, never from source.
 * In development without one, the machine serving Metro is assumed to run the API.
 */
function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
  if (configured) return configured;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (__DEV__ && host) return `http://${host}:3000/api/v1`;
  throw new Error('EXPO_PUBLIC_API_URL is not set');
}

export const env = {
  get apiUrl() {
    return resolveApiUrl();
  },
};
