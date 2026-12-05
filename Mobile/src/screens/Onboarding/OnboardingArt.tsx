import { BellRing, ShieldCheck } from 'lucide-react-native';
import { View } from 'react-native';
import { DayRibbon, Ring } from '../../shared/ui/charts';
import { palettes } from '../../shared/theme/tokens';
import type { SLIDES } from './logic/useOnboarding';

const sky = palettes.light;

/** One illustration per slide, drawn with the same pieces the app uses. */
export function OnboardingArt({ slide }: { slide: (typeof SLIDES)[number] }) {
  if (slide === 'day') {
    return (
      <View style={{ alignSelf: 'stretch' }}>
        <DayRibbon
          nowMinutes={13 * 60}
          trackColor="rgba(255,255,255,0.16)"
          textColor={sky.onSky}
          blocks={[
            { key: 'a', start: 7 * 60, end: 8 * 60, color: '#FFC262', label: '07:00' },
            { key: 'b', start: 10 * 60, end: 12 * 60 + 30, color: '#FFFFFF', label: '10:00' },
            { key: 'c', start: 15 * 60, end: 16 * 60, color: '#3FD0BA', label: '15:00' },
            { key: 'd', start: 20 * 60, end: 21 * 60 + 30, color: '#FF8085', label: '20:00' },
          ]}
        />
      </View>
    );
  }
  const Icon = slide === 'limits' ? ShieldCheck : BellRing;
  return (
    <Ring value={slide === 'limits' ? 0.72 : 1} size={200} color="#FFC262" track="rgba(255,255,255,0.16)">
      <Icon size={64} color={sky.onSky} />
    </Ring>
  );
}
