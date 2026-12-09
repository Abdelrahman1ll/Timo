import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { wellbeing, type PermissionKind } from '../../../../modules/timo-wellbeing';
import { api } from '../../../shared/api/api';
import { addDays, localInstant } from '../../../shared/domain/dates';
import { limitStatuses } from '../../../shared/domain/limits';
import { useNow } from '../../../shared/hooks/useNow';
import { useCapabilities, useDeviceUsage } from '../../../shared/hooks/useUsage';
import { newId } from '../../../shared/services/device';
import { useAppSelector, useCommit, useView } from '../../../shared/store/hooks';
import { exceptionsLeft, newException } from './exceptions';

export type Period = 'day' | 'week' | 'month';
const SPAN: Record<Period, number> = { day: 1, week: 7, month: 30 };

export function useScreenTime() {
  const view = useView();
  const child = useAppSelector((s) => s.session.user?.role === 'CHILD');
  const commit = useCommit();
  const { today } = useNow();
  const [period, setPeriod] = useState<Period>('day');
  const [pendingPermission, setPendingPermission] = useState<PermissionKind | null>(null);
  const [parentPassword, setParentPassword] = useState('');
  const [permissionFailure, setPermissionFailure] = useState<string | null>(null);
  const [verifyPassword, verifyState] = api.useVerifyParentManagementPasswordMutation();
  const from = addDays(today, 1 - SPAN[period]);
  const end = localInstant(addDays(today, 1), '00:00').getTime();
  const device = useDeviceUsage(localInstant(today, '00:00').getTime(), end);
  // Longer periods come from uploaded history: Android keeps detailed events only for a few days.
  const server = api.useUsageSummaryQuery({ from, to: today });
  const { capabilities, refresh } = useCapabilities();

  const fromDevice = period === 'day' && device.granted;
  const apps = fromDevice
    ? device.usage.map((u) => ({
        key: u.packageName,
        name: device.apps.find((a) => a.packageName === u.packageName)?.label ?? u.packageName,
        minutes: Math.round(u.totalMs / 60_000),
      }))
    : (server.data?.apps ?? []).map((a) => ({ key: a.appIdentifier, name: a.appName, minutes: Math.round(a.durationSec / 60) }));
  const totalMinutes = fromDevice ? Math.round(device.totalMs / 60_000) : server.data ? Math.round(server.data.totalSec / 60) : null;

  const limits = view.limits
    .filter((l) => l.isEnabled)
    .map((limit) => ({
      limit,
      status: limitStatuses(view, device.byPackage, today).find((s) => s.id === limit.id),
      exceptionsLeft: exceptionsLeft(limit, today),
    }))
    .filter((entry) => entry.status);

  // Data saved before parental rules existed has none.
  const parentRules = view.restrictions ?? [];
  const managed = parentRules.length > 0;
  useEffect(() => {
    if (!device.granted) return;
    const timer = setInterval(device.refresh, 30_000);
    return () => clearInterval(timer);
  }, [device.granted, device.refresh]);

  const setProtection = async (enabled: boolean) => {
    if (managed && !enabled) return;
    await wellbeing.setMonitoring(enabled);
    refresh();
  };

  return {
    platform: Platform.OS,
    child,
    available: wellbeing.isAvailable,
    canReadUsage: wellbeing.canReadUsage,
    period,
    setPeriod,
    totalMinutes,
    apps: apps.slice(0, 12),
    daily: period === 'day' ? [] : (server.data?.days ?? []),
    limits,
    measured: device.granted,
    capabilities,
    managed,
    parentRules,
    usageByPackage: device.byPackage,
    usageIcons: Object.fromEntries(device.apps.map((app) => [app.packageName, app.icon])),
    warningPercent: view.settings.limitWarningPercent,
    phoneMs: device.totalMs,
    today,
    grant: async (kind: PermissionKind) => {
      if (!child) {
        setPendingPermission(kind);
        setParentPassword('');
        setPermissionFailure(null);
        return;
      }
      await wellbeing.requestPermission(kind);
      refresh();
    },
    pendingPermission,
    closePermissionPrompt: () => {
      if (!verifyState.isLoading) setPendingPermission(null);
    },
    parentPassword,
    setParentPassword,
    permissionFailure,
    verifyPermissionPassword: async () => {
      if (!pendingPermission) return;
      try {
        await verifyPassword(parentPassword).unwrap();
        await wellbeing.requestPermission(pendingPermission);
        setPendingPermission(null);
        setParentPassword('');
        setPermissionFailure(null);
        refresh();
      } catch {
        setPermissionFailure('Incorrect parent password.');
      }
    },
    verifyingPermission: verifyState.isLoading,
    setProtection,
    allow: (id: string) => {
      const limit = view.limits.find((l) => l.id === id);
      if (limit && exceptionsLeft(limit, today) > 0) {
        commit({ type: 'limit.exception', limitId: id, exception: newException(limit, today, newId()) });
      }
    },
  };
}
