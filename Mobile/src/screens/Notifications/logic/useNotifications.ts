import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';
import { api } from '../../../shared/api/api';
import { useNow } from '../../../shared/hooks/useNow';
import { planNotifications, planTexts } from '../../../shared/notifications/planner';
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

  // Having looked at them is reading them. Done on the way out, so the new ones stay marked while on screen.
  const unread = inbox.data?.unread ?? 0;
  const leaving = useRef(() => {});
  useEffect(() => {
    leaving.current = () => {
      if (unread) void markAll();
    };
  }, [unread, markAll]);
  useEffect(() => () => leaving.current(), []);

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
      planTexts(t),
      now,
    ).slice(0, 10),
    items: inbox.data?.items ?? [],
    unread,
    offline: inbox.isError,
    markRead: (id: string) => void markRead(id),
    markAll: () => void markAll(),
  };
}
