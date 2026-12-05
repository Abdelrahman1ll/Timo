import { Inbox } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { formatDate, toLocalDate, toLocalTime } from '../../../shared/domain/dates';
import { useTheme } from '../../../shared/theme/useTheme';
import { AppText, Button } from '../../../shared/ui/controls';
import { Empty, Notice } from '../../../shared/ui/feedback';
import { ListItem, Screen, Section } from '../../../shared/ui/layout';
import { useNotifications } from '../logic/useNotifications';

export function NotificationsScreen() {
  const { t, i18n } = useTranslation('notifications');
  const { colors } = useTheme();
  const model = useNotifications();
  const when = (instant: number | string) => {
    const date = new Date(instant);
    return `${formatDate(toLocalDate(date), i18n.language, { weekday: 'short', day: 'numeric', month: 'short' })} ${toLocalTime(date)}`;
  };
  return (
    <Screen testID="notifications-screen" title={t('title')} back>
      {!model.allowed ? <Notice tone="coral" message={t('blocked')} actionLabel={t('enable')} onAction={() => void model.enable()} /> : null}
      {!model.enabled ? <Notice message={t('disabled')} /> : null}
      <Section title={t('upcoming')}>
        {model.upcoming.length === 0 ? <AppText tone="muted">{t('noUpcoming')}</AppText> : null}
        {model.upcoming.map((n) => (
          <ListItem key={n.key} title={n.title} subtitle={`${when(n.fireAt)} · ${n.body}`} />
        ))}
      </Section>
      <Section title={t('history')} action={model.unread ? <Button kind="plain" label={t('markAll')} onPress={model.markAll} testID="mark-all" /> : null}>
        {model.offline ? <Notice message={t('common:offline')} /> : null}
        {model.items.length === 0 ? <Empty icon={Inbox} message={t('empty')} /> : null}
        {model.items.map((n) => (
          <ListItem
            key={n.id}
            title={n.title}
            subtitle={`${n.body}\n${when(n.createdAt)}`}
            onPress={n.readAt ? undefined : () => model.markRead(n.id)}
            trailing={n.readAt ? undefined : <View accessibilityLabel={t('unread')} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} />}
          />
        ))}
      </Section>
    </Screen>
  );
}
