import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import { useEffect } from 'react';
import { dismissProblem, allowSharing, declineSharing, stopSharing, useChildShare } from '../../../shared/live/childShare';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../shared/theme/useTheme';
import { AppText, Button } from '../../../shared/ui/controls';
import { SharingBanner } from '../SharingBanner';

/** Requests require a deliberate child action; the sharing banner remains visible until stopped. */
export function LiveShareOverlay() {
  const { t } = useTranslation('liveShare');
  const { session, phase, problem } = useChildShare();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!problem) return;
    Alert.alert(t(`problems.${problem}`));
    dismissProblem();
  }, [problem, t]);
  if (!session) return null;
  if (phase === 'requested') {
    return (
      <View testID="live-ask" accessibilityLiveRegion="assertive" style={[styles.ask, { top: insets.top, backgroundColor: colors.surface, borderColor: colors.coral }]}>
        <AppText variant="heading" tone="coral">{t('requestTitle', { name: session.parentName })}</AppText>
        <AppText>
          {t('requestBody', { what: t(`kinds.${session.kind}`), details: t(`requestDetails.${session.kind}`) })}
        </AppText>
        <Button testID="live-allow" label={t('allow')} onPress={() => void allowSharing()} />
        <Button testID="live-decline" kind="danger" label={t('decline')} onPress={() => void declineSharing()} />
      </View>
    );
  }
  return <SharingBanner session={session} starting={phase === 'starting' || phase === 'validating' || phase === 'requesting_permission' || phase === 'connecting' || phase === 'establishing_media'} interrupted={phase === 'interrupted' || phase === 'reconnecting'} onStop={() => void stopSharing()} />;
}

const styles = StyleSheet.create({
  ask: {
    position: 'absolute',
    start: 12,
    end: 12,
    zIndex: 1000,
    gap: 8,
    padding: 16,
    borderWidth: 2,
    borderRadius: 14,
  },
});
