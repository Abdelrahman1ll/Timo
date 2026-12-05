import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { localStore } from './secureStorage';

export const newId = () => Crypto.randomUUID();

export const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export async function deviceInfo() {
  let installationId = await localStore.read<string>('installationId');
  if (!installationId) {
    installationId = newId();
    await localStore.write('installationId', installationId);
  }
  return {
    installationId,
    name: Device.deviceName ?? Device.modelName ?? Platform.OS,
    platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
    osVersion: String(Platform.Version),
    appVersion: Constants.expoConfig?.version,
  };
}
