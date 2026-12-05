import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { radius, space } from '../../shared/theme/tokens';
import { useTheme } from '../../shared/theme/useTheme';
import { DayRibbon, Ring, type RibbonBlock } from '../../shared/ui/charts';
import { AppText } from '../../shared/ui/controls';

export function DayHero({ score, blocks, nowMinutes }: { score: number | null; blocks: RibbonBlock[]; nowMinutes: number }) {
  const { t } = useTranslation('home');
  const { colors } = useTheme();
  return (
    <LinearGradient colors={colors.sky} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
      <View style={styles.top}>
        <Ring value={(score ?? 0) / 100} size={104} stroke={10} color="#FFC262" track="rgba(255,255,255,0.18)">
          <AppText variant="numeral" color={colors.onSky} testID="home-score">
            {score ?? '–'}
          </AppText>
        </Ring>
        <View style={{ flex: 1 }}>
          <AppText variant="title" color={colors.onSky}>
            {t('score')}
          </AppText>
          {score === null ? <AppText color={colors.onSky}>{t('noScore')}</AppText> : null}
        </View>
      </View>
      <DayRibbon blocks={blocks} nowMinutes={nowMinutes} trackColor="rgba(255,255,255,0.16)" textColor={colors.onSky} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.card + 6, padding: space.xl, gap: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
});
