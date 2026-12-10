import { Check, Volume2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { wellbeing, type SpeechResult } from '../../../modules/timo-wellbeing';
import { notificationSound, presentNow, saveNotificationSound, soundChoices, speak, type NotificationSound as Choice } from '../../shared/notifications/scheduler';
import { applyLocally } from '../../shared/services/sync';
import { useTheme } from '../../shared/theme/useTheme';
import { AppText, Button, Field } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';
import { ListItem } from '../../shared/ui/layout';

const PROBLEMS = { silent: 'soundSilent', noVoice: 'voiceMissing' } as const;

/**
 * What a notification sounds like on this phone: its title read aloud, or a sound.
 * Tapping a choice plays it; nothing changes until it is saved.
 */
export function NotificationSound() {
  const { t, i18n } = useTranslation('settings');
  const { colors } = useTheme();
  const [saved, setSaved] = useState<Choice | null>(null);
  const [picked, setPicked] = useState<Choice | null>(null);
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void notificationSound().then((choice) => {
      setSaved(choice);
      setPicked(choice);
    });
  }, []);

  const preview = async (choice: Choice) => {
    setPicked(choice);
    setProblem(null);
    let result: SpeechResult = 'spoken';
    if (choice === 'voice') {
      if (wellbeing.canSpeak) result = await wellbeing.speak(t('voiceSample'), i18n.language);
      else await speak(t('voiceSample'));
    } else if (Platform.OS === 'android') {
      result = await wellbeing.playSound(choice);
    }
    if (result !== 'spoken') setProblem(result);
  };

  const save = async () => {
    if (!picked) return;
    setSaving(true);
    try {
      await saveNotificationSound(picked);
      // Reminders already scheduled move to the new sound.
      await applyLocally();
      setSaved(picked);
      // A real notification, so what was chosen is heard the way it will arrive.
      await presentNow(`sound-test-${Date.now()}`, { title: t('voiceSample'), body: t('soundTest'), data: { type: 'TEST' } }, 'reminders');
      if (picked === 'voice') await wellbeing.speak(t('voiceSample'), i18n.language);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Field label={t('sound')}>
      <AppText variant="caption" tone="muted">
        {t('soundHint')}
      </AppText>
      {soundChoices(Platform.OS).map((choice) => (
        <ListItem
          key={choice}
          testID={`sound-${choice}`}
          title={t(`sounds.${choice}`)}
          subtitle={choice === 'voice' ? t('voiceHint') : undefined}
          selected={picked === choice}
          leading={<Volume2 size={20} color={picked === choice ? colors.primary : colors.line} />}
          trailing={
            saved === choice ? (
              <AppText variant="label" tone="teal">
                {t('soundCurrent')}
              </AppText>
            ) : picked === choice ? (
              <Check size={20} color={colors.primary} />
            ) : undefined
          }
          onPress={() => void preview(choice)}
        />
      ))}
      {problem ? <Notice testID="sound-problem" tone="coral" message={t(PROBLEMS[problem])} /> : null}
      {problem === 'noVoice' ? (
        <Button testID="voice-settings" kind="plain" label={t('voiceSettings')} onPress={() => void wellbeing.openVoiceSettings()} />
      ) : null}
      <Button testID="sound-save" label={t('soundSave')} loading={saving} disabled={!picked || picked === saved} onPress={() => void save()} />
    </Field>
  );
}
