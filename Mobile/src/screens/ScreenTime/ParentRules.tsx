import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { ParentRule } from '../../shared/api/types';
import { splitMinutes } from '../../shared/domain/dates';
import { allowanceFor } from '../../shared/domain/limits';
import { useTheme } from '../../shared/theme/useTheme';
import { ListItem, Section } from '../../shared/ui/layout';

export function ParentRules({
  rules,
  usageMs,
  phoneMs,
  measured,
  today,
}: {
  rules: ParentRule[];
  usageMs: Record<string, number>;
  phoneMs: number;
  measured: boolean;
  today: string;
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
      {rules.map((rule) => (
        <ListItem
          key={rule.id}
          testID={`parent-rule-${rule.appIdentifier}`}
          leading={<Lock size={20} color={colors.primary} />}
          title={rule.appIdentifier === '*' ? t('common:native.wholePhone') : rule.appName}
          subtitle={describe(rule)}
        />
      ))}
    </Section>
  );
}
