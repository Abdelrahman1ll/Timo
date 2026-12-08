import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { ControlledApp } from '../../shared/api/types';
import { splitMinutes } from '../../shared/domain/dates';
import { allowanceFor } from '../../shared/domain/limits';
import { useTheme } from '../../shared/theme/useTheme';
import { AppText, Button } from '../../shared/ui/controls';
import { ListItem } from '../../shared/ui/layout';
import { usageProgress } from '../ScreenTime/logic/usageProgress';

export function AppRow({
  app,
  today,
  warningPercent = 80,
  onOpen,
  onToggle,
}: {
  app: ControlledApp;
  today: string;
  warningPercent?: number;
  onOpen: () => void;
  onToggle: () => void;
}) {
  const { t } = useTranslation('childControl');
  const { colors } = useTheme();
  const time = (m: number) => (m >= 60 ? t('common:duration', splitMinutes(m)) : t('common:minutesShort', { count: m }));
  const { rule } = app;
  const used = Math.round(app.usedSec / 60);
  const parts = [t(app.isSystem ? 'systemApp' : 'downloadedApp')];
  const allowance = rule && !rule.blocked ? allowanceFor(rule, today) : null;
  const usage = allowance === null ? null : { allowance, progress: usageProgress(app.usedSec * 1000, allowance) };
  const tone = usage?.progress.reached ? 'coral' : usage && usage.progress.percent >= warningPercent ? 'sun' : 'primary';
  if (rule?.blocked) parts.unshift(t('blocked'));
  if (usage) {
    parts.push(t('appUsageProgress', {
      used: time(usage.progress.usedMinutes),
      allowed: time(usage.allowance),
      remaining: time(usage.progress.remainingMinutes),
    }));
  } else {
    parts.push(t('used', { time: time(used) }));
  }
  if (rule) {
    for (const window of rule.blockWindows ?? []) parts.push(t('hours', { start: window.start, end: window.end }));
  }
  return (
    <View>
      <ListItem
        testID={`app-${app.appIdentifier}`}
        title={app.displayName}
        subtitle={parts.join(' · ')}
        onPress={onOpen}
        trailing={
          <Button testID={`block-${app.appIdentifier}`} kind={rule?.blocked ? 'secondary' : 'danger'} label={rule?.blocked ? t('unblock') : t('block')} onPress={onToggle} />
        }
      />
      {usage ? (
        <>
          <View
            testID={`app-progress-${app.appIdentifier}`}
            accessibilityRole="progressbar"
            accessibilityLabel={t('appUsageProgress', {
              used: time(usage.progress.usedMinutes),
              allowed: time(usage.allowance),
              remaining: time(usage.progress.remainingMinutes),
            })}
            accessibilityValue={{ min: 0, max: 100, now: usage.progress.percent }}
            style={{ height: 6, marginHorizontal: 16, marginBottom: 8, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.line }}
          >
            <View
              testID={`app-progress-fill-${app.appIdentifier}`}
              style={{ width: `${usage.progress.percent}%`, height: '100%', backgroundColor: colors[tone] }}
            />
          </View>
          {usage.progress.reached ? (
            <AppText testID={`app-limit-reached-${app.appIdentifier}`} variant="caption" tone="coral">
              {t('reached')}
            </AppText>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
