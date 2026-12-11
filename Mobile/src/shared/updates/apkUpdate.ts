import { wellbeing } from '../../../modules/timo-wellbeing';
import { env } from '../config/env';
import { deviceInfo } from '../services/device';

let looking: Promise<string | null> | null = null;

async function look(): Promise<string | null> {
  const [{ installationId }, versionCode] = await Promise.all([deviceInfo(), wellbeing.appVersionCode()]);
  const query = `versionCode=${versionCode}&clientId=${encodeURIComponent(installationId)}`;
  const response = await fetch(`${env.apiUrl}/apk-releases/latest?${query}`);
  // 204: this is the newest, or the server has not come to this phone yet.
  if (response.status !== 200) return null;
  const { url, sha256 } = (await response.json()) as { url: string; sha256: string };
  return wellbeing.downloadApk(url, sha256);
}

/** Android: the path of a newer version of the app, downloaded and ready to install; otherwise null. */
export function findNewApk(): Promise<string | null> {
  // A development build is replaced from the computer.
  if (__DEV__ || !wellbeing.canInstallApk) return Promise.resolve(null);
  looking ??= look()
    .catch((error: Error) => {
      console.warn('New version not downloaded:', error.message);
      return null;
    })
    .finally(() => (looking = null));
  return looking;
}
