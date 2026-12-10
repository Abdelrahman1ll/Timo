import { Tabs } from 'expo-router/js-tabs';
import { Hourglass, House, ListChecks, Timer, UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PermissionsPrompt } from '../../screens/ScreenTime/PermissionsPrompt';
import { useAppSelector } from '../../shared/store/hooks';
import { fonts } from '../../shared/theme/fonts';
import { useTheme } from '../../shared/theme/useTheme';

const TABS = [
  ['home', 'home', House],
  ['tasks', 'tasks', ListChecks],
  ['focus', 'focus', Timer],
  ['screen-time', 'screenTime', Hourglass],
  ['profile', 'profile', UserRound],
] as const;

export default function TabsLayout() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);
  const focusing = useAppSelector((s) => !!s.data.focus);
  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            height: 58 + bottomInset,
            paddingTop: 6,
            paddingBottom: bottomInset,
          },
          tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 16 },
        }}
      >
        {TABS.map(([name, key, Icon]) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title: t(`common:tabs.${key}`),
              tabBarButtonTestID: `tab-${name}`,
              tabBarIcon: ({ color, size }) => <Icon color={String(color)} size={size} />,
              // A running focus session takes the whole screen.
              ...(name === 'focus' && focusing ? { tabBarStyle: { display: 'none' as const } } : null),
            }}
          />
        ))}
        <Tabs.Screen name="statistics" options={{ tabBarItemStyle: { display: 'none' } }} />
        <Tabs.Screen name="ai-connect" options={{ tabBarItemStyle: { display: 'none' } }} />
      </Tabs>
      <PermissionsPrompt />
    </>
  );
}
