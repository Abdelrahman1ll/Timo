import { Image } from 'expo-image';
import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { ParentRule } from '../../shared/api/types';
import { splitMinutes } from '../../shared/domain/dates';
import { allowanceFor } from '../../shared/domain/limits';
import { useTheme } from '../../shared/theme/useTheme';
import { AppText } from '../../shared/ui/controls';
import { ListItem, Section } from '../../shared/ui/layout';
import { usageProgress } from './logic/usageProgress';

export function ParentRules({
  rules,
  usageMs,
  phoneMs,
  measured,
  today,
  icons = {},
  warningPercent = 80,
}: {
  rules: ParentRule[];
  usageMs: Record<string, number>;
  phoneMs: number;
  measured: boolean;
  today: string;
  icons?: Record<string, string | null>;
  warningPercent?: number;
}) {
  const { t } = useTranslation('screenTime');
  const { colors } = useTheme();
  if (!rules.length) return null;
  const time = (m: number) => (m >= 60 ? t('common:duration', splitMinutes(m)) : t('common:minutesShort', { count: m }));
  const describe = (rule: ParentRule) => {
    if (rule.blocked) return t('parentBlocked');
    const parts: string[] = [];
    const allowance = allowanceFor(rule, today);
    if (allowance !== null) {
      const used = Math.floor((rule.appIdentifier === '*' ? phoneMs : (usageMs[rule.appIdentifier] ?? 0)) / 60_000);
      parts.push(
        measured ? t('left', { left: time(Math.max(0, allowance - used)), total: time(allowance) }) : t('parentBudget', { total: time(allowance) }),
      );
    }
    for (const window of rule.blockWindows ?? []) parts.push(t('parentHours', { start: window.start, end: window.end }));
    return parts.join(' · ');
  };
  return (
    <Section title={t('fromParent')}>
      {rules.map((rule) => {
        const allowance = allowanceFor(rule, today);
        if (!measured || rule.appIdentifier === '*' || allowance === null) {
          return (
            <ListItem
              key={rule.id}
              testID={`parent-rule-${rule.appIdentifier}`}
              leading={<Lock size={20} color={colors.primary} />}
              title={rule.appIdentifier === '*' ? t('common:native.wholePhone') : rule.appName}
              subtitle={describe(rule)}
            />
          );
        }

        const progress = usageProgress(usageMs[rule.appIdentifier] ?? 0, allowance);
        const tone = progress.reached ? 'coral' : progress.percent >= warningPercent ? 'sun' : 'primary';
        const icon = icons[rule.appIdentifier];
        const summary = t('appUsageProgress', {
          used: time(progress.usedMinutes),
          allowed: time(allowance),
          remaining: time(progress.remainingMinutes),
        });
        return (
          <View key={rule.id} testID={`parent-usage-${rule.appIdentifier}`}>
            <ListItem
              testID={`parent-rule-${rule.appIdentifier}`}
              leading={
                icon ? (
                  <Image source={{ uri: `data:image/png;base64,${icon}` }} style={{ width: 40, height: 40, borderRadius: 10 }} />
                ) : (
                  <Lock size={20} color={colors.primary} />
                )
              }
              title={rule.appName}
              subtitle={summary}
              trailing={<AppText tone={tone} variant="label">{progress.percent}%</AppText>}
            />
            <View
              testID={`parent-progress-${rule.appIdentifier}`}
              accessibilityRole="progressbar"
              accessibilityLabel={t('appUsageProgress', {
                used: time(progress.usedMinutes),
                allowed: time(allowance),
                remaining: time(progress.remainingMinutes),
              })}
              accessibilityValue={{ min: 0, max: 100, now: progress.percent }}
              style={{ height: 6, marginHorizontal: 16, marginBottom: 8, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.line }}
            >
              <View
                testID={`parent-progress-fill-${rule.appIdentifier}`}
                style={{ width: `${progress.percent}%`, height: '100%', backgroundColor: colors[tone] }}
              />
            </View>
            {progress.reached ? (
              <AppText testID={`parent-limit-reached-${rule.appIdentifier}`} variant="caption" tone="coral">
                {t('reached')}
              </AppText>
            ) : null}
          </View>
        );
      })}
    </Section>
  );
}
