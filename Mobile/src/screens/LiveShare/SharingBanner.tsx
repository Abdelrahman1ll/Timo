import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleAlert, Smartphone } from 'lucide-react-native';
import type { LiveSession } from '../../shared/api/types';
import { space } from '../../shared/theme/tokens';
import { useTheme } from '../../shared/theme/useTheme';
import { AppText, Button } from '../../shared/ui/controls';

/** Stays on every screen for as long as anything is shared. */
export function SharingBanner({ session, starting, interrupted = false, onStop }: { session: LiveSession; starting: boolean; interrupted?: boolean; onStop: () => void }) {
  const { t } = useTranslation('liveShare');
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      testID="live-banner"
      accessibilityLiveRegion="assertive"
      style={[styles.banner, { top: insets.top + space.sm, backgroundColor: colors.surface, borderColor: interrupted ? colors.coral : colors.primary }]}
    >
      {starting ? <ActivityIndicator size="small" color={colors.primary} /> : interrupted ? <CircleAlert size={14} color={colors.coral} /> : <Smartphone size={14} color={colors.primary} />}
      <View style={styles.dot} />
      <AppText variant="label" tone={interrupted ? 'coral' : 'ink'} numberOfLines={1} style={styles.label}>
        {starting ? t('starting') : interrupted ? t('interrupted', { defaultValue: 'Connection interrupted' }) : t('banner', { name: session.parentName, what: t(`kinds.${session.kind}`) })}
      </AppText>
      <Button testID="live-stop" kind="danger" label={t('stop')} onPress={onStop} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute', end: space.sm, maxWidth: 220, flexDirection: 'row', alignItems: 'center',
    gap: space.xs, paddingHorizontal: space.sm, paddingVertical: space.xs,
    borderWidth: 1, borderRadius: 999,
    shadowColor: '#000000', shadowOpacity: 0.12, shadowRadius: 6, elevation: 4,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#22C55E' },
  label: { flexShrink: 1 },
});
