import { router } from 'expo-router';
import { api } from '../api/api';
import { runSync } from './sync';
import { accountVault, tokenStore, type SavedAccount } from './secureStorage';
import { sessionActions } from '../store/session';
import { store } from '../store/store';

export async function saveIfAdminContext(account: SavedAccount) {
  const existing = await accountVault.list();
  if (account.user.role === 'ADMIN' || existing.some((a) => a.user.role === 'ADMIN')) {
    await accountVault.upsert(account);
  }
}

export async function switchToAccount(account: SavedAccount) {
  await tokenStore.set({ accessToken: account.accessToken, refreshToken: account.refreshToken });
  store.dispatch(sessionActions.signedIn({ user: account.user, deviceId: account.deviceId }));
  store.dispatch(api.util.resetApiState());
  router.replace(account.user.role === 'ADMIN' ? '/admin' : '/home');
  if (account.user.role !== 'ADMIN') void runSync();
}
