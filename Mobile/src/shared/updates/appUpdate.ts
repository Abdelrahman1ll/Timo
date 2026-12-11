import NetInfo from '@react-native-community/netinfo';
import * as Updates from 'expo-updates';
import { AppState } from 'react-native';

/** How long the loading screen waits to hear whether there is a new version. */
export const CHECK_WAIT_MS = 5_000;
/** How long it waits for the download. A slower one carries on and is used the next time the app opens. */
export const DOWNLOAD_WAIT_MS = 30_000;

let checking: Promise<boolean> | null = null;
let downloading: Promise<boolean> | null = null;

/** Whether the server has a newer version for this phone now: it sends them to a few phones at a time. */
function check(): Promise<boolean> {
  checking ??= Updates.checkForUpdateAsync()
    .then((result) => result.isAvailable)
    .catch(() => false)
    .finally(() => (checking = null));
  return checking;
}

function download(): Promise<boolean> {
  downloading ??= Updates.fetchUpdateAsync()
    .then((result) => result.isNew)
    .catch((error: Error) => {
      console.warn('Update download failed:', error.message);
      return false;
    })
    .finally(() => (downloading = null));
  return downloading;
}

function within(work: Promise<boolean>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<boolean>((resolve) => (timer = setTimeout(resolve, ms, false)));
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Downloads the new version if there is one, without restarting: it is used the next time the app opens. */
export async function downloadUpdate(): Promise<boolean> {
  // Off in development builds, where the code comes from the computer.
  if (!Updates.isEnabled) return false;
  return (await check()) && download();
}

/** Run behind the loading screen: downloads a new version and restarts into it before the app shows. */
export async function updateAtLaunch(): Promise<void> {
  if (!Updates.isEnabled) return;
  try {
    if ((await NetInfo.fetch()).isConnected === false) return;
    if (!(await within(check(), CHECK_WAIT_MS))) return;
    if (await within(download(), DOWNLOAD_WAIT_MS)) await Updates.reloadAsync();
  } catch (error) {
    console.warn('Update skipped:', (error as Error).message);
  }
}

/**
 * Looks again when the internet comes back and when the app returns to the screen. Nothing restarts
 * while someone is using it.
 */
export function watchForUpdates(): () => void {
  let online: boolean | null = null;
  const stopNet = NetInfo.addEventListener((state) => {
    const connected = !!state.isConnected;
    // The first report is the state at launch, which updateAtLaunch already covers.
    if (online === false && connected) void downloadUpdate();
    online = connected;
  });
  const appState = AppState.addEventListener('change', (next) => {
    if (next === 'active') void downloadUpdate();
  });
  return () => {
    stopNet();
    appState.remove();
  };
}
