import { useState } from 'react';
import type { Settings } from '../../../shared/api/types';
import { runSync } from '../../../shared/services/sync';
import { useCommit, useView } from '../../../shared/store/hooks';

export const TOGGLES = [
  'notificationsEnabled', 'soundEnabled', 'vibrationEnabled', 'taskReminders',
  'routineReminders', 'habitReminders', 'limitWarnings', 'announcements',
] as const;

/** Bounds mirror the server's validation, so a saved value is never refused. */
export const NUMBERS = {
  focus: [
    ['focusMinutes', 5, 1, 240],
    ['shortBreakMinutes', 1, 1, 60],
    ['longBreakMinutes', 5, 1, 90],
    ['sessionsBeforeLong', 1, 1, 12],
    ['dailyFocusGoalMinutes', 15, 15, 960],
    ['dailyScreenGoalMinutes', 15, 15, 1440],
  ],
  notifications: [
    ['limitWarningPercent', 5, 50, 95],
    ['snoozeMinutes', 5, 1, 120],
  ],
} as const;

export function useSettings() {
  const view = useView();
  const commit = useCommit();
  const [result, setResult] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);
  const update = (patch: Partial<Settings>) => commit({ type: 'settings.update', patch });
  const allowed = view.settings.focusAllowedApps;
  return {
    settings: view.settings,
    applications: view.applications,
    update,
    toggleAllowed: (identifier: string) =>
      update({ focusAllowedApps: allowed.includes(identifier) ? allowed.filter((a) => a !== identifier) : [...allowed, identifier] }),
    syncing,
    result,
    sync: async () => {
      setSyncing(true);
      setResult(await runSync());
      setSyncing(false);
    },
  };
}
