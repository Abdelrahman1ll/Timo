import { useTranslation } from 'react-i18next';
import { AppText, Button } from '../../shared/ui/controls';

const KEYS = [
  ['back', 'keyBack'],
  ['home', 'keyHome'],
  ['recents', 'keyRecents'],
] as const;

/** Switches control on during a screen viewing, with the phone's three buttons. */
export function ControlBar({
  available,
  on,
  onToggle,
  onKey,
}: {
  available: boolean | null;
  on: boolean;
  onToggle: () => void;
  onKey: (key: 'back' | 'home' | 'recents') => void;
}) {
  const { t } = useTranslation('liveView');
  if (available === false) return <AppText tone="muted" testID="live-control-unavailable">{t('controlUnavailable')}</AppText>;
  if (available === null) return null;
  return (
    <>
      <Button testID="live-control" kind="secondary" label={t(on ? 'controlOff' : 'control')} onPress={onToggle} />
      {on ? (
        <>
          <AppText tone="muted">{t('controlHint')}</AppText>
          {KEYS.map(([key, label]) => (
            <Button key={key} testID={`live-key-${key}`} kind="plain" label={t(label)} onPress={() => onKey(key)} />
          ))}
        </>
      ) : null}
    </>
  );
}
