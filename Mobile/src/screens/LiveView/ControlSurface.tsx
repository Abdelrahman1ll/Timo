import { useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { controlPoint, type Size } from './logic/controlPoint';

/** Lies over the picture and turns the parent's taps and swipes into the child's. */
export function ControlSurface({ video, onInput }: { video: Size; onInput: (input: object) => void }) {
  const view = useRef<Size>({ width: 0, height: 0 });
  const start = useRef<{ x: number; y: number; at: number } | null>(null);
  const point = ({ nativeEvent }: GestureResponderEvent) => controlPoint(nativeEvent.locationX, nativeEvent.locationY, view.current, video);
  return (
    <View
      testID="live-control-surface"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent }) => {
        view.current = nativeEvent.layout;
      }}
      onStartShouldSetResponder={() => true}
      // The page must not scroll away with a swipe meant for the child's phone.
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        const from = point(event);
        start.current = from && { ...from, at: Date.now() };
      }}
      onResponderRelease={(event) => {
        const from = start.current;
        start.current = null;
        if (!from) return;
        const to = point(event) ?? from;
        onInput({ t: 'touch', x1: from.x, y1: from.y, x2: to.x, y2: to.y, ms: Date.now() - from.at });
      }}
    />
  );
}
