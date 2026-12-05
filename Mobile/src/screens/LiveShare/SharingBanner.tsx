import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LiveSession } from '../../shared/api/types';
import { space } from '../../shared/theme/tokens';
import { useTheme } from '../../shared/theme/useTheme';
import { AppText, Button } from '../../shared/ui/controls';

/** Stays on every screen for as long as anything is shared. */
export function SharingBanner({ session, starting, onStop }: { session: LiveSession; starting: boolean; onStop: () => void }) {
  const { t } = useTranslation('liveShare');
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      testID="live-banner"
      accessibilityLiveRegion="assertive"
      style={[styles.banner, { top: insets.top, backgroundColor: colors.surface, borderColor: colors.coral }]}
    >
      <AppText variant="heading" tone="coral" style={{ flex: 1 }}>
        {starting ? t('starting') : t('banner', { name: session.parentName, what: t(`kinds.${session.kind}`) })}
      </AppText>
      <Button testID="live-stop" label={t('stop')} onPress={onStop} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute', start: space.sm, end: space.sm, flexDirection: 'row', alignItems: 'center',
    gap: space.sm, padding: space.md, borderWidth: 2, borderRadius: 14,
  },
});
