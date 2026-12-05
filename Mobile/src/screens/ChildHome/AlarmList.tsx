import { AlarmClock, Bell } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { formatDate, toLocalDate, toLocalTime } from '../../shared/domain/dates';
import { useTheme } from '../../shared/theme/useTheme';
import { AppText } from '../../shared/ui/controls';
import { ListItem, Section } from '../../shared/ui/layout';
import type { ChildHome } from './logic/useChildHome';

export function AlarmList({ alarms, recent }: Pick<ChildHome, 'alarms' | 'recent'>) {
  const { t, i18n } = useTranslation('childHome');
  const { colors } = useTheme();
  const when = (at: number | string) => {
    const date = new Date(at);
    return `${formatDate(toLocalDate(date), i18n.language, { weekday: 'short', day: 'numeric', month: 'short' })} ${toLocalTime(date)}`;
  };
  return (
    <Section title={t('alarms')}>
      {alarms.length === 0 ? <AppText tone="muted">{t('noAlarms')}</AppText> : null}
      {alarms.map((alarm) => (
        <ListItem
          key={alarm.key}
          testID={`child-alarm-${alarm.title}`}
          leading={<AlarmClock size={22} color={colors.coral} />}
          title={alarm.title}
          subtitle={`${when(alarm.fireAt)} · ${alarm.body}`}
        />
      ))}
      {recent.map((item) => (
        <ListItem
          key={item.id}
          leading={<Bell size={22} color={colors.muted} />}
          title={item.title}
          subtitle={t('recent', { when: when(item.createdAt) })}
        />
      ))}
    </Section>
  );
}
