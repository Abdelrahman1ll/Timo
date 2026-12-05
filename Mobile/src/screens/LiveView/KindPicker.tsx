import { useTranslation } from 'react-i18next';
import type { LiveKind } from '../../shared/api/types';
import { AppText, Button } from '../../shared/ui/controls';

const KINDS: LiveKind[] = ['SCREEN', 'CAMERA', 'MICROPHONE'];

export function KindPicker({ onPick }: { onPick: (kind: LiveKind) => void }) {
  const { t } = useTranslation('liveView');
  return (
    <>
      <AppText tone="muted">{t('intro')}</AppText>
      {KINDS.map((kind) => (
        <Button key={kind} testID={`live-${kind}`} label={t(`kinds.${kind}`)} onPress={() => onPick(kind)} />
      ))}
    </>
  );
}
