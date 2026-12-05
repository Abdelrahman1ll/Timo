import { useColorScheme } from 'react-native';
import { useAppSelector } from '../store/hooks';
import { selectView } from '../store/data';
import { palettes } from './tokens';

export function useTheme() {
  const system = useColorScheme();
  const preference = useAppSelector((state) => selectView(state).settings.theme);
  const scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  return { scheme, colors: palettes[scheme] };
}
