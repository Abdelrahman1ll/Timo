// Stand-ins for native code and the network. Tests run offline: every request fails.
process.env.EXPO_PUBLIC_API_URL = 'http://api.test/api/v1';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@react-native-community/netinfo', () => require('@react-native-community/netinfo/jest/netinfo-mock.js'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const animation = { duration: () => animation, delay: () => animation };
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (component: unknown) => component },
    FadeIn: animation,
    ZoomIn: animation,
    useSharedValue: (value: unknown) => ({ value }),
    useAnimatedProps: (build: () => object) => build(),
    useAnimatedStyle: (build: () => object) => build(),
    useReducedMotion: () => false,
    withTiming: (value: unknown) => value,
    Easing: { out: (easing: unknown) => easing, cubic: 0 },
  };
});
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), navigate: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true), setParams: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Africa/Cairo' }],
}));
jest.mock('expo-secure-store', () => {
  const values = new Map<string, string>();
  return {
    getItemAsync: async (key: string) => values.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void values.set(key, value),
    deleteItemAsync: async (key: string) => void values.delete(key),
  };
});
jest.mock('expo-crypto', () => {
  let next = 0;
  return { randomUUID: () => `00000000-0000-4000-8000-${String(++next).padStart(12, '0')}` };
});
jest.mock('expo-camera', () => {
  const { View } = require('react-native');
  return { CameraView: View, useCameraPermissions: jest.fn(() => [{ granted: true, canAskAgain: true }, jest.fn(async () => ({ granted: true }))]) };
});
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), notificationAsync: jest.fn() }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { MAX: 5, HIGH: 4 },
  AndroidAudioUsage: { ALARM: 4 },
  AndroidAudioContentType: { SONIFICATION: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  setNotificationCategoryAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  getDevicePushTokenAsync: jest.fn(async () => ({ data: 'token' })),
  registerTaskAsync: jest.fn(async () => undefined),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock('react-native-webrtc', () => {
  const { View } = require('react-native');
  class Peer {
    static last: Peer;
    listeners: Record<string, (event: unknown) => void> = {};
    connectionState = 'new';
    remoteDescription: unknown = null;
    transceivers = [{ direction: 'sendrecv', receiver: { track: { kind: 'audio' } } }];
    constructor(configuration?: { iceServers?: { urls?: unknown }[] }) {
      // The real library rewrites `urls` on the objects it is given, which throws on frozen ones.
      for (const server of configuration?.iceServers ?? []) {
        const { urls } = server;
        delete server.urls;
        server.urls = urls;
      }
      Peer.last = this;
    }
    addEventListener(type: string, listener: (event: unknown) => void) {
      this.listeners[type] = listener;
    }
    addTransceiver = jest.fn();
    getTransceivers = () => this.transceivers;
    createOffer = jest.fn(async () => ({ type: 'offer', sdp: 'o' }));
    createAnswer = jest.fn(async () => ({ type: 'answer', sdp: 'a' }));
    setLocalDescription = jest.fn(async () => undefined);
    setRemoteDescription = jest.fn(async (description: unknown) => void (this.remoteDescription = description));
    addIceCandidate = jest.fn(async () => undefined);
    close = jest.fn();
  }
  const stream = () => {
    const track = { stop: jest.fn(), applyConstraints: jest.fn() };
    return { getTracks: () => [track], getVideoTracks: () => [track], release: jest.fn(), toURL: () => 'stream://1' };
  };
  return {
    RTCPeerConnection: Peer,
    RTCIceCandidate: jest.fn((init: object) => init),
    RTCSessionDescription: jest.fn((init: object) => init),
    RTCView: View,
    mediaDevices: { getUserMedia: jest.fn(async () => stream()), getDisplayMedia: jest.fn(async () => stream()) },
  };
});
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('expo-background-task', () => ({ registerTaskAsync: jest.fn(), BackgroundTaskResult: { Success: 1, Failed: 2 } }));
jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: View };
});

global.fetch = jest.fn(async () => {
  throw new TypeError('Network request failed');
}) as unknown as typeof fetch;
