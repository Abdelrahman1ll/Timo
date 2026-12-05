import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import { ReadexPro_500Medium, ReadexPro_700Bold } from '@expo-google-fonts/readex-pro';
import { useFonts } from 'expo-font';

/** Both families draw Arabic and Latin, so the two languages share one voice. */
export const fonts = {
  body: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  strong: 'IBMPlexSansArabic_600SemiBold',
  display: 'ReadexPro_700Bold',
  numeral: 'ReadexPro_500Medium',
};

export const useAppFonts = () =>
  useFonts({
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    ReadexPro_500Medium,
    ReadexPro_700Bold,
  });
