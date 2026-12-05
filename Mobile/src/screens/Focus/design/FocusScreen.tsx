import { router } from 'expo-router';
import { Play } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { formatDate, toLocalTime } from '../../../shared/domain/dates';
import { space } from '../../../shared/theme/tokens';
import { Bars } from '../../../shared/ui/charts';
import { AppText, Button, Chip, Stepper } from '../../../shared/ui/controls';
import { Notice, Progress } from '../../../shared/ui/feedback';
import { Card, ListItem, Screen, Section } from '../../../shared/ui/layout';
import { FocusTimer } from '../FocusTimer';
import { PRESETS } from '../logic/session';
import { useFocus } from '../logic/useFocus';

export function FocusScreen() {
  const { t, i18n } = useTranslation('focus');
  const model = useFocus();
  const done = model.stats?.todayMinutes ?? 0;
  return (
    <Screen testID="focus-screen" title={t('title')}>
      {model.focus ? (
        <FocusTimer focus={model.focus} remainingMs={model.remainingMs} onStop={model.stop} />
      ) : (
        <Card>
          <AppText variant="heading">{t('preset')}</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {PRESETS.map((p) => (
              <Chip
                key={p}
                testID={`preset-${p}`}
                label={t('common:minutesShort', { count: p })}
                selected={!model.custom && model.minutes === p}
                onPress={() => {
                  model.setCustom(false);
                  model.setMinutes(p);
                }}
              />
            ))}
            <Chip testID="preset-custom" label={t('custom')} selected={model.custom} onPress={() => model.setCustom(true)} />
          </View>
          {model.custom ? <Stepper testID="focus-minutes" label={t('minutes')} min={1} max={240} step={5} value={model.minutes} onChange={model.setMinutes} /> : null}
          <Stepper label={t('rest')} max={60} value={model.breakMinutes} onChange={model.setBreakMinutes} />
          <Button testID="focus-start" icon={Play} label={t('start')} onPress={model.start} />
        </Card>
      )}

      <Section title={t('blocked')} action={<Button kind="plain" label={t('manage')} onPress={() => router.push('/apps')} />}>
        {model.blocked.length === 0 ? (
          <AppText tone="muted">{t('noBlocked')}</AppText>
        ) : (
          <>
            {!model.canBlock ? <Notice message={t('cannotBlock')} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
              {model.blocked.map((a) => (
                <Chip key={a.id} label={a.displayName} />
              ))}
            </View>
          </>
        )}
      </Section>

      <Card>
        <AppText variant="heading">{t('goal', { done, goal: model.goal })}</AppText>
        <Progress value={done / model.goal} tone="teal" />
        {model.stats ? (
          <>
            <AppText variant="caption" tone="muted">
              {t('streak', { count: model.stats.goalStreak })}
            </AppText>
            <AppText variant="caption" tone="muted">
              {t('total', { count: model.stats.totalMinutes })}
            </AppText>
            <AppText variant="label">{t('week')}</AppText>
            <Bars tone="teal" data={model.stats.week.map((d) => ({ key: d.date, label: formatDate(d.date, i18n.language, { weekday: 'narrow' }), value: d.minutes }))} />
          </>
        ) : null}
      </Card>

      <Section title={t('history')}>
        {model.history.length === 0 ? <AppText tone="muted">{t('noHistory')}</AppText> : null}
        {model.history.slice(0, 10).map((s) => (
          <ListItem
            key={s.clientId}
            title={t('common:minutesShort', { count: Math.round(s.actualSeconds / 60) })}
            subtitle={`${formatDate(s.localDate, i18n.language, { day: 'numeric', month: 'short' })} ${toLocalTime(new Date(s.startedAt))}`}
            trailing={
              <AppText variant="label" tone={s.status === 'COMPLETED' ? 'teal' : 'muted'}>
                {s.status === 'COMPLETED' ? t('completed') : t('cancelled')}
              </AppText>
            }
          />
        ))}
      </Section>
    </Screen>
  );
}
