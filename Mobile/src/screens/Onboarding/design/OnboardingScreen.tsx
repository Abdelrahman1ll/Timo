import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radius, space } from '../../../shared/theme/tokens';
import { useTheme } from '../../../shared/theme/useTheme';
import { AppText, Button } from '../../../shared/ui/controls';
import { SLIDES, useOnboarding } from '../logic/useOnboarding';
import { OnboardingArt } from '../OnboardingArt';

export function OnboardingScreen() {
  const { t } = useTranslation('onboarding');
  const { colors } = useTheme();
  const { index, slide, isLast, next, skip, switchLanguage } = useOnboarding();
  return (
    <View testID="onboarding-screen" style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient colors={colors.sky} style={styles.sky}>
        <SafeAreaView edges={['top']} style={styles.skyInner}>
          <View style={styles.top}>
            <Button kind="secondary" label={t('language')} onPress={switchLanguage} testID="onboarding-language" />
          </View>
          <Animated.View key={slide} entering={FadeIn.duration(350)} style={styles.art}>
            <OnboardingArt slide={slide} />
          </Animated.View>
        </SafeAreaView>
      </LinearGradient>
      <SafeAreaView edges={['bottom']} style={styles.bottom}>
        <AppText variant="display" testID="onboarding-title">
          {t(`slides.${slide}.title`)}
        </AppText>
        <AppText tone="muted">{t(`slides.${slide}.body`)}</AppText>
        <View style={styles.dots}>
          {SLIDES.map((key, i) => (
            <View key={key} style={[styles.dot, { width: i === index ? 24 : 8, backgroundColor: i === index ? colors.primary : colors.line }]} />
          ))}
        </View>
        <Button label={isLast ? t('start') : t('next')} onPress={next} testID="onboarding-next" />
        {!isLast ? <Button kind="plain" label={t('skip')} onPress={skip} testID="onboarding-skip" /> : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { flex: 1, borderBottomLeftRadius: 40, borderBottomRightRadius: 40 },
  skyInner: { flex: 1, padding: space.xl },
  top: { alignItems: 'flex-end' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bottom: { padding: space.xl, gap: space.md },
  dots: { flexDirection: 'row', gap: space.xs, paddingVertical: space.sm },
  dot: { height: 8, borderRadius: radius.pill },
});
