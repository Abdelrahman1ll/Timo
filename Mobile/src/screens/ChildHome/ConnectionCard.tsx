import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { PairingState } from '../../shared/api/types';
import { formatDate, toLocalDate, toLocalTime } from '../../shared/domain/dates';
import { AppText, Button } from '../../shared/ui/controls';
import { Card, Section } from '../../shared/ui/layout';

/** Who is supervising, how fresh this phone's copy is, and exactly what they can see. */
export function ConnectionCard({
  connection,
  unreachable,
  syncedAt,
}: {
  connection: PairingState | undefined;
  unreachable: boolean;
  syncedAt: number | null;
}) {
  const { t, i18n } = useTranslation('childHome');
  const describe = () => {
    if (!connection) return t('unknown');
    if (connection.status === 'CONNECTED') return t('connected', { name: connection.parentName });
    if (connection.status === 'PENDING') return t('pending', { name: connection.parentName });
    return t('none');
  };
  const when = (at: number) => {
    const date = new Date(at);
    return `${formatDate(toLocalDate(date), i18n.language, { day: 'numeric', month: 'short' })} ${toLocalTime(date)}`;
  };
  return (
    <Section title={t('connection')}>
      <Card testID="child-connection">
        <AppText variant="heading">{describe()}</AppText>
        {unreachable ? <AppText tone="coral">{t('common:offline')}</AppText> : null}
        <AppText variant="caption" tone="muted">
          {syncedAt ? t('synced', { when: when(syncedAt) }) : t('neverSynced')}
        </AppText>
        {connection && connection.status !== 'CONNECTED' ? (
          <Button testID="child-connect" label={t('connect')} onPress={() => router.push('/connect')} />
        ) : null}
        {connection?.status === 'CONNECTED' ? (
          <>
            <AppText variant="heading" tone="primary" testID="child-supervision">
              {t('supervision')}
            </AppText>
            <AppText>{t('sees')}</AppText>
            <AppText>{t('notShared')}</AppText>
          </>
        ) : null}
      </Card>
    </Section>
  );
}
