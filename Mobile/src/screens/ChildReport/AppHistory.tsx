import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { ChildReport } from '../../shared/api/types';
import { formatDate } from '../../shared/domain/dates';
import { Bars } from '../../shared/ui/charts';
import { AppText } from '../../shared/ui/controls';
import { Card, ListItem } from '../../shared/ui/layout';
import { useDuration } from './logic/period';

/** Apps with their time and openings; choosing one shows its history over the period. */
export function AppHistory({ apps, days, selected, onToggle }: {
  apps: ChildReport['apps'];
  days: string[];
  selected: string | null;
  onToggle: (appIdentifier: string) => void;
}) {
  const { t, i18n } = useTranslation('childReport');
  const duration = useDuration();
  if (!apps.length) return <AppText tone="muted">{t('noApps')}</AppText>;
  return (
    <View>
      {apps.map((app) => (
        <View key={app.appIdentifier}>
          <ListItem
            testID={`usage-${app.appIdentifier}`}
            title={app.appName}
            subtitle={t('usage', { time: duration(app.durationSec), count: app.launches })}
            onPress={days.length > 1 ? () => onToggle(app.appIdentifier) : undefined}
          />
          {selected === app.appIdentifier && days.length > 1 ? (
            <Card testID="app-history">
              <AppText variant="label" tone="muted">
                {t('history', { app: app.appName })}
              </AppText>
              <Bars
                height={70}
                format={(minutes) => String(minutes)}
                data={days.map((date, i) => ({ key: date, label: formatDate(date, i18n.language, { weekday: 'narrow' }), value: Math.round(app.daily[i] / 60) }))}
              />
            </Card>
          ) : null}
        </View>
      ))}
    </View>
  );
}
