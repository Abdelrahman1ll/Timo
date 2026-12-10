import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { wellbeing, type SpeechResult } from '../../../modules/timo-wellbeing';
import { presentNow } from '../../shared/notifications/scheduler';
import { Button } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';

const MESSAGES = { spoken: 'voiceOk', silent: 'voiceSilent', noVoice: 'voiceMissing' } as const;

/**
 * Shows a real notification and then reads it, so a phone without a voice for the
 * language says so here instead of staying quiet when a task is due.
 */
export function VoiceTest() {
  const { t, i18n } = useTranslation('settings');
  const [result, setResult] = useState<SpeechResult | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setResult(null);
    try {
      await presentNow('voice-test', { title: t('voiceSample'), body: t('voiceTest'), data: { type: 'TEST' } }, 'reminders');
      setResult(await wellbeing.speak(t('voiceSample'), i18n.language));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button testID="voice-test" kind="secondary" label={t('voiceTest')} loading={busy} onPress={() => void run()} />
      {result ? <Notice testID="voice-result" tone={result === 'spoken' ? 'teal' : 'coral'} message={t(MESSAGES[result])} /> : null}
      {result === 'noVoice' ? (
        <Button testID="voice-settings" kind="plain" label={t('voiceSettings')} onPress={() => void wellbeing.openVoiceSettings()} />
      ) : null}
    </>
  );
}
