import { useTranslation } from 'react-i18next';
import type { SentAlarm } from '../../shared/api/types';
import { formatDate, toLocalDate, toLocalTime } from '../../shared/domain/dates';
import { AppText, Button } from '../../shared/ui/controls';
import { Card, Row } from '../../shared/ui/layout';

/** One alarm and what is known to have happened to it. */
export function AlarmRow({ alarm, onResend, onRemove }: { alarm: SentAlarm; onResend: () => void; onRemove: () => void }) {
  const { t, i18n } = useTranslation('childTasks');
  const when = (at: string) => {
    const date = new Date(at);
    return `${formatDate(toLocalDate(date), i18n.language, { day: 'numeric', month: 'short' })} ${toLocalTime(date)}`;
  };
  const state = !alarm.sendCount
    ? alarm.nextAt && t('waits', { when: when(alarm.nextAt) })
    : alarm.received && alarm.receivedAt
      ? t('received', { when: when(alarm.receivedAt) })
      : alarm.lastSentAt && t('sent', { when: when(alarm.lastSentAt) });
  return (
    <Card testID={`alarm-${alarm.title}`}>
      <AppText variant="heading">{alarm.title}</AppText>
      {alarm.taskTitle && alarm.taskTitle !== alarm.title ? <AppText tone="muted">{alarm.taskTitle}</AppText> : null}
      {state ? <AppText testID={`alarm-state-${alarm.title}`}>{state}</AppText> : null}
      {alarm.sendCount && alarm.nextAt ? <AppText tone="muted">{t('next', { when: when(alarm.nextAt) })}</AppText> : null}
      {alarm.completedAfter ? <AppText tone="teal">{t('doneAfter')}</AppText> : null}
      <Row>
        <Button testID={`resend-${alarm.title}`} kind="secondary" label={t('resend')} onPress={onResend} />
        <Button testID={`delete-alarm-${alarm.title}`} kind="plain" label={t('remove')} onPress={onRemove} />
      </Row>
    </Card>
  );
}
