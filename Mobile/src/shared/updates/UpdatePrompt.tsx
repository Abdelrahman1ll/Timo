import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';
import { wellbeing } from '../../../modules/timo-wellbeing';
import { AppText, Button } from '../ui/controls';
import { Sheet } from '../ui/feedback';
import { findNewApk } from './apkUpdate';

/** Asks to install a new version once it has been downloaded, which happens by itself. */
export function UpdatePrompt() {
  const { t } = useTranslation('common');
  const [path, setPath] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [hint, setHint] = useState<'allow' | 'failed' | null>(null);

  useEffect(() => {
    const look = () => void findNewApk().then((found) => found && setPath(found));
    let online = false;
    const stopNet = NetInfo.addEventListener((state) => {
      if (state.isConnected && !online) look();
      online = !!state.isConnected;
    });
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') look();
    });
    return () => {
      stopNet();
      appState.remove();
    };
  }, []);

  if (!path || dismissed) return null;

  const install = () =>
    void wellbeing
      .installApk(path)
      .then((result) => setHint(result === 'needsPermission' ? 'allow' : null))
      .catch(() => setHint('failed'));

  return (
    <Sheet visible title={t('appUpdate.title')} onClose={() => setDismissed(true)}>
      <AppText>{t('appUpdate.body')}</AppText>
      {hint ? <AppText tone="coral">{t(`appUpdate.${hint}`)}</AppText> : null}
      <Button testID="update-install" label={t('appUpdate.install')} onPress={install} />
      <Button testID="update-later" kind="plain" label={t('appUpdate.later')} onPress={() => setDismissed(true)} />
    </Sheet>
  );
}
