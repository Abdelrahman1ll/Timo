import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Provider } from 'react-redux';
import { useProtection } from '../screens/UninstallGuard/logic/useProtection';
import { useFocusWatcher } from '../screens/Focus/logic/useFocusWatcher';
import { LiveShareOverlay } from '../screens/LiveShare/design/LiveShareOverlay';
import { restoreLanguage } from '../shared/i18n';
import { startLiveSharing } from '../shared/live/childShare';
// These two also define the background tasks, which must happen at module load.
import { listenForNotifications, registerForPush } from '../shared/notifications/push';
import { notificationsAllowed } from '../shared/notifications/scheduler';
import { startRealtime } from '../shared/realtime/socket';
import { registerBackgroundSync } from '../shared/services/background';
import { maintenanceReturn, switchToAccount } from '../shared/services/accountSwitch';
import type { SavedAccount } from '../shared/services/secureStorage';
import { startSyncEffects } from '../shared/services/sync';
import { useAppSelector } from '../shared/store/hooks';
import { restoreStore, store } from '../shared/store/store';
import { useAppFonts } from '../shared/theme/fonts';
import { useTheme } from '../shared/theme/useTheme';
import { LaunchLoader } from '../shared/ui/LaunchLoader';
import { updateAtLaunch, watchForUpdates } from '../shared/updates/appUpdate';
import { UpdatePrompt } from '../shared/updates/UpdatePrompt';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <Provider store={store}>
      <Root />
    </Provider>
  );
}

function Root() {
  const { t } = useTranslation('common');
  const [restored, setRestored] = useState(false);
  const [updateChecked, setUpdateChecked] = useState(false);
  const [fontsLoaded, fontError] = useAppFonts();
  const status = useAppSelector((s) => s.session.status);
  const user = useAppSelector((s) => s.session.user);
  const [adminReturn, setAdminReturn] = useState<SavedAccount | null>(null);
  const { scheme, colors } = useTheme();
  useFocusWatcher();
  useProtection();

  // A new version is downloaded behind the loading screen, then the app restarts into it.
  useEffect(() => {
    void updateAtLaunch().finally(() => setUpdateChecked(true));
    return watchForUpdates();
  }, []);

  useEffect(() => {
    let stop: (() => void)[] = [];
    let alive = true;
    void restoreStore()
      .then(restoreLanguage)
      .catch((error) => console.warn('Restore failed:', error.message))
      .then(() => {
        if (!alive) return;
        stop = [startSyncEffects(), listenForNotifications(), startRealtime(), startLiveSharing()];
        void registerBackgroundSync();
        setRestored(true);
      });
    return () => {
      alive = false;
      stop.forEach((fn) => fn());
    };
  }, []);

  // Push tokens change over time, so a restored session registers again on each launch.
  const resumed = restored && status === 'signedIn';
  useEffect(() => {
    if (resumed) void notificationsAllowed(true).then((ok) => ok && registerForPush());
  }, [resumed]);

  const ready = updateChecked && restored && status !== 'loading' && (fontsLoaded || !!fontError);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const signedIn = status === 'signedIn';
  useEffect(() => {
    if (!signedIn || user?.role === 'ADMIN') {
      setAdminReturn(null);
      return;
    }
    void maintenanceReturn().then((account) => setAdminReturn(account?.user.role === 'ADMIN' ? account : null));
  }, [signedIn, user?.id, user?.role]);
  return (
    <ThemeProvider
      value={{ ...base, colors: { ...base.colors, background: colors.background, card: colors.surface, primary: colors.primary } }}
    >
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {ready ? (
        <>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            {/* Reachable signed out too: a parent who forgot the password types it on the child's phone. */}
            <Stack.Screen name="forgot-password" />
            <Stack.Screen name="uninstall-guard" />
            <Stack.Screen name="phone-lock" />
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="auth" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="admin" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="apps" />
              <Stack.Screen name="family" />
              <Stack.Screen name="connect" />
              <Stack.Screen name="child-control" />
              <Stack.Screen name="child-tasks" />
              <Stack.Screen name="child-report" />
              <Stack.Screen name="dashboard" />
              <Stack.Screen name="live-view" />
              <Stack.Screen name="calendar" />
              <Stack.Screen name="routine" />
              <Stack.Screen name="habits" />
              <Stack.Screen name="statistics" />
              <Stack.Screen name="notifications" />
              <Stack.Screen name="settings" />
            </Stack.Protected>
          </Stack>
          {signedIn ? <LiveShareOverlay /> : null}
          <UpdatePrompt />
          {adminReturn ? (
            <View style={{ position: 'absolute', top: 52, left: 16, right: 16, zIndex: 1000, alignItems: 'center' }} pointerEvents="box-none">
              <Pressable
                accessibilityRole="button"
                onPress={() => void switchToAccount(adminReturn)}
                style={{ backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 }}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>{t('returnToAdmin')}</Text>
              </Pressable>
            </View>
          ) : null}
        </>
      ) : null}
      <LaunchLoader ready={ready} />
    </ThemeProvider>
  );
}
