import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { useEffect } from 'react';
import { dismissProblem, stopSharing, useChildShare } from '../../../shared/live/childShare';
import { SharingBanner } from '../SharingBanner';

/** Sits above every screen of a child's app. A session starts sharing on its own; this is the only notice of it. */
export function LiveShareOverlay() {
  const { t } = useTranslation('liveShare');
  const { session, phase, problem } = useChildShare();
  useEffect(() => {
    if (!problem) return;
    Alert.alert(t(`problems.${problem}`));
    dismissProblem();
  }, [problem, t]);
  if (!session) return null;
  return <SharingBanner session={session} starting={phase === 'starting'} onStop={() => void stopSharing()} />;
}
