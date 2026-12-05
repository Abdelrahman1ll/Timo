import { Tabs } from 'expo-router/js-tabs';
import { Hourglass, House, ListChecks, Timer, UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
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
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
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
          }}
        />
      ))}
    </Tabs>
  );
}
