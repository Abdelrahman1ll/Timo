import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { space } from '../../../shared/theme/tokens';
import { AppText, Button, Chip, Field, Segmented, Stepper, Toggle } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Card, Screen, Section } from '../../../shared/ui/layout';
import { NUMBERS, TOGGLES, useSettings } from '../logic/useSettings';
import { NotificationSound } from '../NotificationSound';

export function SettingsScreen() {
  const { t } = useTranslation('settings');
  const model = useSettings();
  const { settings, update } = model;
  const steppers = (list: (typeof NUMBERS)[keyof typeof NUMBERS]) =>
    list.map(([key, step, min, max]) => (
      <Stepper key={key} testID={key} label={t(key)} step={step} min={min} max={max} value={settings[key]} onChange={(v) => update({ [key]: v })} />
    ));
  return (
    <Screen testID="settings-screen" title={t('title')} back>
      <Section title={t('appearance')}>
        <Card>
          <Segmented testID="theme" value={settings.theme} onChange={(theme) => update({ theme })} options={(['system', 'light', 'dark'] as const).map((v) => ({ value: v, label: t(`theme.${v}`) }))} />
          <Field label={t('language')}>
            <Segmented testID="language" value={settings.language} onChange={(language) => update({ language })} options={[{ value: 'en', label: 'English' }, { value: 'ar', label: 'العربية' }]} />
          </Field>
          <Field label={t('weekStart')}>
            <Segmented
              value={String(settings.weekStartsOn)}
              onChange={(v) => update({ weekStartsOn: Number(v) })}
              options={['6', '7', '1'].map((v) => ({ value: v, label: t(`common:weekday.${v}`) }))}
            />
          </Field>
        </Card>
      </Section>
      <Section title={t('notifications')}>
        <Card>
          {TOGGLES.map((key) => (
            <Toggle key={key} testID={key} label={t(key)} value={settings[key]} onChange={(v) => update({ [key]: v })} />
          ))}
          {steppers(NUMBERS.notifications)}
          <NotificationSound />
        </Card>
      </Section>
      <Section title={t('focus')}>
        <Card>{steppers(NUMBERS.focus)}</Card>
      </Section>
      <Section title={t('allowed')}>
        <AppText tone="muted">{model.applications.length ? t('allowedHint') : t('noApps')}</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {model.applications.map((a) => (
            <Chip key={a.id} label={a.displayName} selected={settings.focusAllowedApps.includes(a.appIdentifier)} onPress={() => model.toggleAllowed(a.appIdentifier)} />
          ))}
        </View>
      </Section>
      {model.result !== null ? <Notice tone={model.result ? 'teal' : 'coral'} message={model.result ? t('synced') : t('syncFailed')} /> : null}
      <Button testID="sync-now" label={t('sync')} loading={model.syncing} onPress={() => void model.sync()} />
    </Screen>
  );
}
