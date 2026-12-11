import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { restoreStore } from '../store/store';
import { findNewApk } from '../updates/apkUpdate';
import { downloadUpdate } from '../updates/appUpdate';
import { applyLocally, runSync } from './sync';

const TASK = 'timo.periodic-sync';

// Keeps alarms rolling forward, usage uploaded and the app up to date while it stays closed.
TaskManager.defineTask(TASK, async () => {
  try {
    await restoreStore();
    await runSync();
    await applyLocally();
    await downloadUpdate();
    await findNewApk();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerBackgroundSync() {
  try {
    // The OS decides the actual timing; this is a floor, not a promise.
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 60 });
  } catch (error) {
    console.warn('Background sync unavailable:', (error as Error).message);
  }
}
