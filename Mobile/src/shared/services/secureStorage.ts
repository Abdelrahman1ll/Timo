import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const TOKENS = 'timo.tokens';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

let cache: Tokens | null | undefined;

/** Tokens live only in the Keychain / Keystore. */
export const tokenStore = {
  async get(): Promise<Tokens | null> {
    if (cache === undefined) {
      const raw = await SecureStore.getItemAsync(TOKENS);
      cache = raw ? (JSON.parse(raw) as Tokens) : null;
    }
    return cache;
  },
  async set({ accessToken, refreshToken }: Tokens) {
    cache = { accessToken, refreshToken };
    await SecureStore.setItemAsync(TOKENS, JSON.stringify(cache), {
      // Readable by background sync after the first unlock.
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  },
  async clear() {
    cache = null;
    await SecureStore.deleteItemAsync(TOKENS);
  },
};

/** Non-secret app state: cached configuration and the offline queue. */
export const localStore = {
  async read<T>(key: string): Promise<T | null> {
    const raw = await AsyncStorage.getItem(`timo.${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  },
  write: (key: string, value: unknown) => AsyncStorage.setItem(`timo.${key}`, JSON.stringify(value)),
  remove: (key: string) => AsyncStorage.removeItem(`timo.${key}`),
};
