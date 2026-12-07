import { useTranslation } from 'react-i18next';
import type { ControlledApp } from '../../shared/api/types';
import { splitMinutes } from '../../shared/domain/dates';
import { allowanceFor } from '../../shared/domain/limits';
import { Button } from '../../shared/ui/controls';
import { ListItem } from '../../shared/ui/layout';

export function AppRow({ app, today, onOpen, onToggle }: { app: ControlledApp; today: string; onOpen: () => void; onToggle: () => void }) {
  const { t } = useTranslation('childControl');
  const time = (m: number) => (m >= 60 ? t('common:duration', splitMinutes(m)) : t('common:minutesShort', { count: m }));
  const { rule } = app;
  const used = Math.round(app.usedSec / 60);
  const parts = [t('used', { time: time(used) })];
  parts.unshift(t(app.isSystem ? 'systemApp' : 'downloadedApp'));
  if (rule?.blocked) parts.unshift(t('blocked'));
  else if (rule) {
    const allowance = allowanceFor(rule, today);
    if (allowance !== null) parts.push(t('left', { time: time(Math.max(0, allowance - used)) }));
    for (const window of rule.blockWindows ?? []) parts.push(t('hours', { start: window.start, end: window.end }));
  }
  return (
    <ListItem
      testID={`app-${app.appIdentifier}`}
      title={app.displayName}
      subtitle={parts.join(' · ')}
      onPress={onOpen}
      trailing={
        <Button testID={`block-${app.appIdentifier}`} kind={rule?.blocked ? 'secondary' : 'danger'} label={rule?.blocked ? t('unblock') : t('block')} onPress={onToggle} />
      }
    />
  );
}
