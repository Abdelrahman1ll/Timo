import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet } from 'react-native';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const splashLogo = require('../../../assets/images/splash-icon.png');

const MIN_DURATION_MS = 1000;

/** Rotates the splash icon smoothly while the app initializes. */
export function LaunchLoader({ ready }: { ready: boolean }) {
  const [done, setDone] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const [spin] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), MIN_DURATION_MS);
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1400,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    spinLoop.start();
    return () => {
      clearTimeout(timer);
      spinLoop.stop();
    };
  }, [spin]);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    Animated.timing(fade, {
      toValue: 0,
      duration: 240,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setDone(true);
    });
  }, [ready, minElapsed, fade]);

  if (done) return null;

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Animated.View
      pointerEvents="none"
      onLayout={() => void SplashScreen.hideAsync()}
      style={[styles.container, { opacity: fade }]}
    >
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Image source={splashLogo} style={styles.logo} resizeMode="contain" />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#1E3A8A',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  logo: {
    width: 72,
    height: 72,
  },
});
