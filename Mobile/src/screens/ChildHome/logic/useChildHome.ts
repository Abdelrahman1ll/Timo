import { useTranslation } from 'react-i18next';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { api } from '../../../shared/api/api';
import { addDays, localInstant } from '../../../shared/domain/dates';
import { allowanceFor } from '../../../shared/domain/limits';
import { overdueTasks, type Occurrence } from '../../../shared/domain/recurrence';
import { useNow } from '../../../shared/hooks/useNow';
import { useCapabilities, useDeviceUsage } from '../../../shared/hooks/useUsage';
import { planNotifications } from '../../../shared/notifications/planner';
import { useAppSelector, useCommit, useView } from '../../../shared/store/hooks';
import { daySchedule, parentWork } from './schedule';

const SHOWN_ALARMS = 3;

export function useChildHome() {
  const view = useView();
  const commit = useCommit();
  const { t } = useTranslation();
  const { now, today } = useNow();
  const name = useAppSelector((s) => s.session.user?.name ?? '');
  const syncedAt = useAppSelector((s) => s.data.syncedAt);
  const pending = useAppSelector((s) => s.data.outbox.length);
  const rejected = useAppSelector((s) => s.data.rejected);
  const snoozes = useAppSelector((s) => s.data.snoozes);
  const status = api.usePairingStatusQuery();
  const inbox = api.useNotificationsQuery();
  const usage = useDeviceUsage(localInstant(today, '00:00').getTime(), localInstant(addDays(today, 1), '00:00').getTime());
  const { capabilities } = useCapabilities();

  // Data saved before parental rules existed has none.
  const rules = view.restrictions ?? [];
  const phone = rules.find((r) => r.appIdentifier === '*');
  const allowance = phone && !phone.blocked ? allowanceFor(phone, today) : null;
  const used = Math.floor(usage.totalMs / 60_000);
  const phoneTime =
    allowance !== null && usage.granted ? { allowance, used, remaining: Math.max(0, allowance - used) } : null;
  const topApps = usage.usage.slice(0, 4).map((entry) => ({
    key: entry.packageName,
    name: usage.apps.find((app) => app.packageName === entry.packageName)?.label ?? entry.packageName,
    minutes: Math.round(entry.totalMs / 60_000),
  }));

  let enforcement: 'ok' | 'permissions' | 'unsupported' = 'ok';
  if (rules.length) {
    if (!wellbeing.canReadUsage) enforcement = 'unsupported';
    else if (capabilities && !(capabilities.usageAccess && capabilities.overlay && capabilities.monitoring)) enforcement = 'permissions';
  }

  const rings = planNotifications(view, snoozes, { task: '', taskNow: '', routine: '', habit: '' }, now).filter(
    (n) => n.type === 'ALARM' && n.urgent,
  );
  // A repeating alarm is listed once, at its next ring.
  const alarms = rings.filter((ring, i) => rings.findIndex((other) => other.sourceId === ring.sourceId) === i);

  return {
    name,
    today,
    connection: status.data,
    unreachable: status.isError,
    syncedAt,
    pending,
    rejected: rejected.length ? t('common:rejected', { message: rejected[rejected.length - 1] }) : null,
    rules,
    phoneBlocked: !!phone?.blocked,
    phoneTime,
    enforcement,
    measured: usage.granted,
    usageByPackage: usage.byPackage,
    phoneMs: usage.totalMs,
    screenMinutes: Math.round(usage.totalMs / 60_000),
    topApps,
    schedule: daySchedule(view, today),
    work: parentWork(view.tasks, today),
    overdue: overdueTasks(view.tasks, today, now),
    alarms: alarms.slice(0, SHOWN_ALARMS),
    recent: (inbox.data?.items ?? []).filter((n) => n.type === 'ALARM').slice(0, SHOWN_ALARMS),
    toggle: (task: Occurrence) =>
      commit({ type: 'task.complete', id: task.id, date: task.occurrenceDate, completed: !task.completed }),
  };
}

export type ChildHome = ReturnType<typeof useChildHome>;
