import { useTranslation } from 'react-i18next';
import type { LiveKind } from '../../shared/api/types';
import { AppText, Button } from '../../shared/ui/controls';

const KINDS: LiveKind[] = ['SCREEN', 'CAMERA', 'MICROPHONE'];

/** An iPhone cannot share its whole screen from inside an app, so `screen` is false for one. */
export function KindPicker({ onPick, screen = true }: { onPick: (kind: LiveKind) => void; screen?: boolean }) {
  const { t } = useTranslation('liveView');
  return (
    <>
      <AppText tone="muted">{t('intro')}</AppText>
      {KINDS.filter((kind) => screen || kind !== 'SCREEN').map((kind) => (
        <Button key={kind} testID={`live-${kind}`} label={t(`kinds.${kind}`)} onPress={() => onPick(kind)} />
      ))}
    </>
  );
}
