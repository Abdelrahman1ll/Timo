import { useTranslation } from 'react-i18next';
import type { ChildProgress } from '../../shared/api/types';
import { AppText } from '../../shared/ui/controls';
import { Progress } from '../../shared/ui/feedback';
import { Card, Row } from '../../shared/ui/layout';

export function ProgressCard({ summary }: { summary: ChildProgress['summary'] }) {
  const { t } = useTranslation('childTasks');
  return (
    <Card>
      <AppText variant="label" tone="muted">
        {t('progress')}
      </AppText>
      <AppText variant="numeral" testID="child-percent">
        {t('percent', { value: summary.percentage })}
      </AppText>
      <Progress value={summary.percentage / 100} tone="teal" />
      <Row style={{ justifyContent: 'space-between' }}>
        <AppText testID="count-completed">{`${t('completed')}: ${summary.completed}`}</AppText>
        <AppText testID="count-pending">{`${t('pending')}: ${summary.pending}`}</AppText>
        <AppText testID="count-overdue" tone={summary.overdue ? 'coral' : 'ink'}>{`${t('overdue')}: ${summary.overdue}`}</AppText>
      </Row>
    </Card>
  );
}
