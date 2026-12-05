import { useTranslation } from 'react-i18next';
import { Notice } from '../../../shared/ui/feedback';
import { Screen } from '../../../shared/ui/layout';
import { KindPicker } from '../KindPicker';
import { useLiveView } from '../logic/useLiveView';
import { Viewer } from '../Viewer';

export function LiveViewScreen() {
  const { t } = useTranslation('liveView');
  const model = useLiveView();
  return (
    <Screen testID="live-view-screen" back title={t('title')}>
      {model.failure ? <Notice testID="live-failure" tone="coral" message={model.failure} /> : null}
      {model.ended ? <Notice testID="live-ended" message={t(`ended.${model.ended}`)} /> : null}
      {model.busy ? <Viewer model={model} /> : <KindPicker onPick={(kind) => void model.start(kind)} />}
    </Screen>
  );
}
