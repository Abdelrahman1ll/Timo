import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import type { ActiveFocus } from '../../shared/store/data';
import { radius, space } from '../../shared/theme/tokens';
import { useTheme } from '../../shared/theme/useTheme';
import { Ring } from '../../shared/ui/charts';
import { AppText, Button } from '../../shared/ui/controls';
import { countdown } from './logic/session';

export function FocusTimer({ focus, remainingMs, onStop }: { focus: ActiveFocus; remainingMs: number; onStop: () => void }) {
  const { t } = useTranslation('focus');
  const { colors } = useTheme();
  const total = focus.endsAt - focus.startedAt;
  const resting = focus.phase === 'break';
  return (
    <LinearGradient colors={colors.sky} style={styles.panel}>
      <AppText variant="title" color={colors.onSky}>
        {resting ? t('onBreak') : t('focusing')}
      </AppText>
      <Ring value={1 - remainingMs / total} size={240} stroke={14} color={resting ? '#3FD0BA' : '#FFC262'} track="rgba(255,255,255,0.18)">
        <AppText variant="numeral" color={colors.onSky} testID="focus-countdown" style={styles.time}>
          {countdown(remainingMs)}
        </AppText>
      </Ring>
      <Button testID="focus-stop" kind="secondary" label={resting ? t('skip') : t('stop')} onPress={onStop} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: radius.card + 6, padding: space.xl, gap: space.xl, alignItems: 'center' },
  time: { fontSize: 52, lineHeight: 68, fontVariant: ['tabular-nums'] },
});
