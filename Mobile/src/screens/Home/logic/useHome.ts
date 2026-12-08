import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../shared/api/api';
import { addDays, diffDays, localInstant, minutesOfDay, weekdayOf } from '../../../shared/domain/dates';
import { limitStatuses } from '../../../shared/domain/limits';
import { habitProgress } from '../../../shared/domain/progress';
import { occurrencesOn, overdueTasks } from '../../../shared/domain/recurrence';
import { useNow } from '../../../shared/hooks/useNow';
import { useDeviceUsage } from '../../../shared/hooks/useUsage';
import { planNotifications } from '../../../shared/notifications/planner';
import { useAppSelector, useCommit, useView } from '../../../shared/store/hooks';
import { useTheme } from '../../../shared/theme/useTheme';
import type { RibbonBlock } from '../../../shared/ui/charts';

export function useHome() {
  const view = useView();
  const commit = useCommit();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { now, today } = useNow();
  const name = useAppSelector((s) => s.session.user?.name ?? '');
  const pending = useAppSelector((s) => s.data.outbox.length);
  const rejected = useAppSelector((s) => s.data.rejected);
  const snoozes = useAppSelector((s) => s.data.snoozes);
  const dashboard = api.useDashboardQuery(today);
  const usage = useDeviceUsage(localInstant(today, '00:00').getTime(), localInstant(addDays(today, 1), '00:00').getTime());

  const tasks = useMemo(() => occurrencesOn(view.tasks, today), [view.tasks, today]);
  const habits = view.habits
    .map((h) => ({ habit: h, progress: habitProgress(h, today, view.settings.weekStartsOn) }))
    .filter((h) => h.progress.scheduledToday);

  const blocks: RibbonBlock[] = [
    ...view.routines
      .filter((r) => r.isActive)
      .flatMap((r) => r.items.filter((i) => i.days.includes(weekdayOf(today))))
      .map((i) => ({
        key: i.id,
        start: minutesOfDay(i.startTime),
        end: i.endTime ? minutesOfDay(i.endTime) : minutesOfDay(i.startTime) + 30,
        color: '#FFC262',
        label: `${i.title} ${i.startTime}`,
      })),
    ...tasks
      .map((task) => {
        const dueDate = task.date && task.dueDate
          ? addDays(task.occurrenceDate, diffDays(task.date, task.dueDate))
          : task.dueDate ?? task.date ?? task.occurrenceDate;
        const time = task.startTime ?? (dueDate === today ? task.dueTime : null);
        if (!time) return null;
        const start = minutesOfDay(time);
        const end = task.startTime && task.dueTime && dueDate === today ? minutesOfDay(task.dueTime) : start + 30;
        return { key: task.id, start, end, color: task.completed ? '#3FD0BA' : '#FFFFFF', label: `${task.title} ${time}` };
      })
      .filter((block): block is NonNullable<typeof block> => block !== null),
  ];

  const upcoming = planNotifications(
    view,
    snoozes,
    { task: '{time}', taskNow: '', routine: '{time}', habit: '' },
    now,
  ).slice(0, 4);

  // Prefer this phone's own measurement; otherwise what devices have uploaded.
  const screenMinutes = usage.granted ? Math.round(usage.totalMs / 60_000) : (dashboard.data?.today.screenMinutes ?? null);
  const topApps = usage.granted
    ? usage.usage.slice(0, 4).map((u) => ({
        key: u.packageName,
        name: usage.apps.find((a) => a.packageName === u.packageName)?.label ?? u.packageName,
        minutes: Math.round(u.totalMs / 60_000),
      }))
    : (dashboard.data?.topApps ?? []).slice(0, 4).map((a) => ({ key: a.appIdentifier, name: a.appName, minutes: Math.round(a.durationSec / 60) }));

  return {
    name,
    today,
    nowMinutes: now.getHours() * 60 + now.getMinutes(),
    blocks,
    tasks,
    overdue: overdueTasks(view.tasks, today, now).length,
    habitsDone: habits.filter((h) => h.progress.done).length,
    habitsTotal: habits.length,
    score: dashboard.data?.today.score ?? null,
    focusMinutes: dashboard.data?.today.focusMinutes ?? 0,
    week: dashboard.data?.week ?? [],
    screenMinutes,
    topApps,
    limits: usage.granted ? limitStatuses(view, usage.byPackage, today) : [],
    upcoming,
    offline: dashboard.isError,
    pending,
    rejected: rejected.length ? t('common:rejected', { message: rejected[rejected.length - 1] }) : null,
    accent: colors.primary,
    toggle: (id: string, completed: boolean) => commit({ type: 'task.complete', id, date: today, completed }),
  };
}
