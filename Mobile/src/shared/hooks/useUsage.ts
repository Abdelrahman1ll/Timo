import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { wellbeing, type AppUsage, type Capabilities, type InstalledApp } from '../../../modules/timo-wellbeing';

/** Re-read on every return to the app: permissions are granted in system settings. */
export function useCapabilities() {
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const refresh = useCallback(
    () => void wellbeing.getCapabilities().then(setCapabilities).catch((error: Error) => console.warn('Could not read device capabilities:', error.message)),
    [],
  );
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);
  return { capabilities, refresh };
}

/** Usage measured on this device. Empty where the platform does not expose it. */
export function useDeviceUsage(startMs: number, endMs: number) {
  const [usage, setUsage] = useState<AppUsage[]>([]);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [revision, setRevision] = useState(0);
  const { capabilities } = useCapabilities();
  const granted = wellbeing.canReadUsage && !!capabilities?.usageAccess;
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    if (!granted) return;
    let alive = true;
    void Promise.all([wellbeing.getUsage(startMs, endMs), wellbeing.getInstalledApps()]).then(([u, a]) => {
      if (!alive) return;
      const known = new Set(a.map((app) => app.packageName));
      setApps(a);
      setUsage(u.filter((x) => known.has(x.packageName)).sort((x, y) => y.totalMs - x.totalMs));
    }).catch((error: Error) => console.warn('Could not read app usage:', error.message));
    return () => {
      alive = false;
    };
  }, [granted, startMs, endMs, capabilities, revision]);
  const byPackage = Object.fromEntries(usage.map((u) => [u.packageName, u.totalMs]));
  return { granted, usage, apps, byPackage, totalMs: usage.reduce((n, u) => n + u.totalMs, 0), refresh };
}
