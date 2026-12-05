import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';
import { api } from '../../../shared/api/api';
import { useNow } from '../../../shared/hooks/useNow';
import { planNotifications } from '../../../shared/notifications/planner';
import { notificationsAllowed } from '../../../shared/notifications/scheduler';
import { useAppSelector, useView } from '../../../shared/store/hooks';

export function useNotifications() {
  const view = useView();
  const { t } = useTranslation();
  const { now } = useNow();
  const snoozes = useAppSelector((s) => s.data.snoozes);
  const inbox = api.useNotificationsQuery();
  const [markRead] = api.useMarkReadMutation();
  const [markAll] = api.useMarkAllReadMutation();
  const [allowed, setAllowed] = useState(true);

  const check = useCallback((ask: boolean) => notificationsAllowed(ask).then((ok) => {
    setAllowed(ok);
    return ok;
  }), []);
  useEffect(() => void check(false), [check]);

  return {
    allowed,
    enabled: view.settings.notificationsEnabled,
    enable: async () => {
      // After a refusal the OS only lets the user change it in settings.
      if (!(await check(true))) await Linking.openSettings();
    },
    upcoming: planNotifications(
      view,
      snoozes,
      { task: t('common:reminder.task'), taskNow: t('common:reminder.now'), routine: t('common:reminder.routine'), habit: t('common:reminder.habit') },
      now,
    ).slice(0, 10),
    items: inbox.data?.items ?? [],
    unread: inbox.data?.unread ?? 0,
    offline: inbox.isError,
    markRead: (id: string) => void markRead(id),
    markAll: () => void markAll(),
  };
}
