import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { radius, space, type Tone } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { AppText } from './controls';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function Ring({
  value,
  size = 160,
  stroke = 12,
  color,
  track,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const progress = useSharedValue(0);
  useEffect(() => {
    const target = Math.max(0, Math.min(1, value));
    progress.value = reduced ? target : withTiming(target, { duration: 600 });
  }, [value, reduced, progress]);
  const animated = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - progress.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? colors.raised} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? colors.primary}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${length} ${length}`}
          animatedProps={animated}
          fill="none"
        />
      </Svg>
      {children}
    </View>
  );
}

export function Bars({
  data,
  tone = 'primary',
  height = 120,
  format = String,
}: {
  data: { key: string; label: string; value: number }[];
  tone?: Tone;
  height?: number;
  format?: (value: number) => string;
}) {
  const { colors } = useTheme();
  const max = Math.max(1, ...data.map((d) => d.value));
  const labelled = data.length <= 10;
  return (
    <View style={[styles.bars, { gap: labelled ? space.sm : 2 }]}>
      {data.map((d) => (
        <View key={d.key} accessible accessibilityLabel={`${d.label}: ${format(d.value)}`} style={styles.column}>
          {labelled ? (
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {d.value ? format(d.value) : ''}
            </AppText>
          ) : null}
          <View style={{ height, justifyContent: 'flex-end', alignSelf: 'stretch' }}>
            <View style={{ height: Math.max(3, (d.value / max) * height), borderRadius: 6, backgroundColor: d.value ? colors[tone] : colors.raised }} />
          </View>
          {labelled ? (
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {d.label}
            </AppText>
          ) : null}
        </View>
      ))}
    </View>
  );
}

export interface RibbonBlock {
  key: string;
  /** Minutes from midnight. */
  start: number;
  end: number;
  color: string;
  label: string;
}

const FIRST_HOUR = 5;

/**
 * The signature of the app: the waking day as one strip, with what is planned laid on it
 * and a marker for now. Time runs in the reading direction.
 */
export function DayRibbon({ blocks, nowMinutes, trackColor, textColor }: { blocks: RibbonBlock[]; nowMinutes: number; trackColor: string; textColor: string }) {
  const from = FIRST_HOUR * 60;
  const span = 24 * 60 - from;
  const position = (minutes: number) => `${(Math.max(0, Math.min(span, minutes - from)) / span) * 100}%` as const;
  return (
    <View accessible accessibilityLabel={blocks.map((b) => b.label).join(', ')}>
      <View style={[styles.ribbon, { backgroundColor: trackColor }]}>
        {blocks.map((b) => (
          <View
            key={b.key}
            style={{
              position: 'absolute',
              top: 6,
              bottom: 6,
              start: position(b.start),
              width: `${Math.max(1.4, (Math.max(b.end - b.start, 15) / span) * 100)}%`,
              borderRadius: 5,
              backgroundColor: b.color,
            }}
          />
        ))}
        <View style={[styles.now, { start: position(nowMinutes), backgroundColor: textColor }]} />
      </View>
      <View style={styles.hours}>
        {[6, 12, 18, 23].map((h) => (
          <AppText key={h} variant="caption" color={textColor}>
            {String(h).padStart(2, '0')}:00
          </AppText>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end' },
  column: { flex: 1, alignItems: 'center', gap: space.xs },
  ribbon: { height: 44, borderRadius: radius.control },
  now: { position: 'absolute', top: -4, bottom: -4, width: 3, borderRadius: 2 },
  hours: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xs, opacity: 0.85 },
});
