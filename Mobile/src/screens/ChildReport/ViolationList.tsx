import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { ChildReport } from '../../shared/api/types';
import { formatDate } from '../../shared/domain/dates';
import { AppText } from '../../shared/ui/controls';
import { ListItem } from '../../shared/ui/layout';
import { useDuration } from './logic/period';

export function ViolationList({ violations }: { violations: ChildReport['violations'] }) {
  const { t, i18n } = useTranslation('childReport');
  const duration = useDuration();
  return (
    <View>
      {violations.map((v) => {
        const app = v.appIdentifier === '*' ? t('phone') : v.appName;
        const used = duration(v.usedMinutes * 60);
        return (
          <ListItem
            key={`${v.date}:${v.appIdentifier}`}
            title={v.blocked ? t('usedBlocked', { app, used }) : t('over', { app, used, allowed: duration(v.allowanceMinutes * 60) })}
            subtitle={formatDate(v.date, i18n.language, { weekday: 'long', day: 'numeric', month: 'short' })}
          />
        );
      })}
      {violations.length ? null : <AppText tone="muted">{t('noViolations')}</AppText>}
      <AppText variant="caption" tone="muted">
        {t('checked')}
      </AppText>
    </View>
  );
}
