import { useTranslation } from 'react-i18next';
import type { ChildReport } from '../../shared/api/types';
import { AppText } from '../../shared/ui/controls';
import { Card } from '../../shared/ui/layout';
import { useDuration } from './logic/period';

export function TotalsCard({ totals }: { totals: ChildReport['totals'] }) {
  const { t } = useTranslation('childReport');
  const duration = useDuration();
  return (
    <Card>
      <AppText variant="label" tone="muted">
        {t('total')}
      </AppText>
      {totals.averageSec === null ? (
        <AppText testID="report-no-data">{t('noData')}</AppText>
      ) : (
        <>
          <AppText variant="numeral" testID="report-total">
            {duration(totals.screenSec)}
          </AppText>
          <AppText tone="muted">{t('average', { time: duration(totals.averageSec) })}</AppText>
        </>
      )}
      <AppText>{t('tasks', { done: totals.tasksDone, total: totals.tasksTotal })}</AppText>
      <AppText>{t('alarms', { received: totals.alarmsReceived, sent: totals.alarmsSent })}</AppText>
    </Card>
  );
}
