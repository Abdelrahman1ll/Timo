import { useTranslation } from 'react-i18next';
import { AppText, Button, Input } from '../../../shared/ui/controls';
import { Notice } from '../../../shared/ui/feedback';
import { Card, Screen } from '../../../shared/ui/layout';
import { minutesUntilMidnight, usePhoneLock } from '../logic/usePhoneLock';

/** Opened from the lock that covers a child's phone once its time is up: the parent types their password here. */
export function PhoneLockScreen() {
  const { t } = useTranslation('phoneLock');
  const model = usePhoneLock();
  const choices = [
    { id: 'half-hour', label: t('openHalfHour'), minutes: () => 30 },
    { id: 'hour', label: t('openHour'), minutes: () => 60 },
    { id: 'today', label: t('openToday'), minutes: () => minutesUntilMidnight() },
  ];
  return (
    <Screen testID="phone-lock-screen" title={t('title')} subtitle={t('subtitle')} back>
      {!model.child ? (
        <Card>
          <AppText testID="phone-lock-not-child">{t('notChild')}</AppText>
          <Button testID="phone-lock-close" kind="secondary" label={t('close')} onPress={model.close} />
        </Card>
      ) : model.opened ? (
        <Card>
          <Notice testID="phone-lock-opened" tone="teal" message={t('opened')} />
          <Button testID="phone-lock-close" label={t('close')} onPress={model.close} />
        </Card>
      ) : (
        <Card>
          <Input
            testID="phone-lock-password"
            label={t('password')}
            value={model.password}
            onChangeText={model.setPassword}
            secureTextEntry
            error={model.failure ? t(model.failure) : null}
          />
          {choices.map((choice) => (
            <Button
              key={choice.id}
              testID={`phone-lock-${choice.id}`}
              label={choice.label}
              loading={model.busy}
              disabled={!model.password}
              onPress={() => void model.open(choice.minutes())}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
