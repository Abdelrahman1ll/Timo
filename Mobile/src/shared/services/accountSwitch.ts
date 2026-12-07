import { router } from 'expo-router';
import { api } from '../api/api';
import { runSync } from './sync';
import { accountVault, localStore, tokenStore, type SavedAccount } from './secureStorage';
import { sessionActions } from '../store/session';
import { store } from '../store/store';

export async function saveIfAdminContext(account: SavedAccount) {
  const existing = await accountVault.list();
  if (account.user.role === 'ADMIN' || existing.some((a) => a.user.role === 'ADMIN')) {
    await accountVault.upsert(account);
  }
}

const MAINTENANCE_RETURN = 'maintenance-return';

export async function maintenanceReturn(): Promise<SavedAccount | null> {
  return localStore.read<SavedAccount>(MAINTENANCE_RETURN);
}

export async function enterMaintenance(account: SavedAccount, admin: SavedAccount) {
  await localStore.write(MAINTENANCE_RETURN, admin);
  await switchToAccount(account, { keepMaintenanceReturn: true });
}

export async function switchToAccount(account: SavedAccount, options: { keepMaintenanceReturn?: boolean } = {}) {
  // Changing between accounts saved on this phone is not impersonation. It must
  // never leave a misleading "return to admin" banner behind.
  if (!options.keepMaintenanceReturn) await localStore.remove(MAINTENANCE_RETURN);
  await tokenStore.set({ accessToken: account.accessToken, refreshToken: account.refreshToken });
  store.dispatch(sessionActions.signedIn({ user: account.user, deviceId: account.deviceId }));
  store.dispatch(api.util.resetApiState());
  router.replace(account.user.role === 'ADMIN' ? '/admin' : '/home');
  if (account.user.role !== 'ADMIN') void runSync();
}
