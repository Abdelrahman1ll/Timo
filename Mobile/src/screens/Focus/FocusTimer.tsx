import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ActiveFocus } from '../../shared/store/data';
import { space } from '../../shared/theme/tokens';
import { useTheme } from '../../shared/theme/useTheme';
import { Ring } from '../../shared/ui/charts';
import { AppText, Button } from '../../shared/ui/controls';
import { countdown } from './logic/session';

/**
 * Fills the whole screen with the countdown and one way out, so a glance at the
 * phone says only "keep going". The screen stays on while this is in front.
 */
export function FocusTimer({ focus, remainingMs, onStop }: { focus: ActiveFocus; remainingMs: number; onStop: () => void }) {
  const { t } = useTranslation('focus');
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  useKeepAwake();
  const total = focus.endsAt - focus.startedAt;
  const resting = focus.phase === 'break';
  return (
    <LinearGradient testID="focus-full" colors={colors.sky} style={styles.fill}>
      <SafeAreaView style={styles.content}>
        <AppText variant="title" color={colors.onSky}>
          {resting ? t('onBreak') : t('focusing')}
        </AppText>
        <Ring value={1 - remainingMs / total} size={Math.min(340, width - 64)} stroke={16} color={resting ? '#3FD0BA' : '#FFC262'} track="rgba(255,255,255,0.18)">
          <AppText variant="numeral" color={colors.onSky} testID="focus-countdown" style={styles.time}>
            {countdown(remainingMs)}
          </AppText>
        </Ring>
        <Button testID="focus-stop" kind="secondary" label={resting ? t('skip') : t('stop')} onPress={onStop} />
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly', padding: space.xl },
  time: { fontSize: 68, lineHeight: 88, fontVariant: ['tabular-nums'] },
});
