import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { Eye, EyeOff, Minus, Plus, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  I18nManager,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatDate, localInstant, toLocalDate, toLocalTime } from '../domain/dates';
import { fonts } from '../theme/fonts';
import { radius, space, type Tone } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { useScreenFocus } from './screenFocus';

const variants = {
  display: { fontFamily: fonts.display, fontSize: 28, lineHeight: 38 },
  title: { fontFamily: fonts.display, fontSize: 20, lineHeight: 30 },
  numeral: { fontFamily: fonts.numeral, fontSize: 32, lineHeight: 42 },
  heading: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23 },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 20 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18 },
};

export function AppText({
  variant = 'body',
  tone = 'ink',
  color,
  style,
  ...rest
}: TextProps & { variant?: keyof typeof variants; tone?: Tone; color?: string }) {
  const { colors } = useTheme();
  return <Text {...rest} style={[variants[variant], { color: color ?? colors[tone] }, style]} />;
}

const tap = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon: Icon,
  loading,
  disabled,
  testID,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'plain';
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  const background = { primary: colors.primary, secondary: colors.raised, danger: colors.raised, plain: 'transparent' }[kind];
  const foreground = { primary: colors.onPrimary, secondary: colors.ink, danger: colors.coral, plain: colors.primary }[kind];
  const off = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.button, { backgroundColor: background, opacity: off ? 0.5 : pressed ? 0.8 : 1 }]}
    >
      {loading ? <ActivityIndicator color={foreground} /> : Icon ? <Icon size={18} color={foreground} /> : null}
      <AppText variant="heading" color={foreground}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function IconButton({
  icon: Icon,
  label,
  onPress,
  tone = 'ink',
  testID,
  count = 0,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  tone?: Tone;
  testID?: string;
  /** Shown in a red circle over the icon; hidden at zero. */
  count?: number;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.icon, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Icon size={22} color={colors[tone]} />
      {count > 0 ? (
        <View testID={testID ? `${testID}-count` : undefined} pointerEvents="none" style={styles.count}>
          <Text allowFontScaling={false} style={styles.countText}>{count > 99 ? '99+' : count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, color, testID }: { label: string; selected?: boolean; onPress?: () => void; color?: string; testID?: string }) {
  const { colors } = useTheme();
  const accent = color ?? colors.primary;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? accent : colors.raised }]}
    >
      <AppText variant="label" color={selected ? '#FFFFFF' : colors.ink}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  testID,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.raised }]}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={testID ? `${testID}-${option.value}` : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, active && { backgroundColor: colors.surface }]}
          >
            <AppText variant="label" tone={active ? 'ink' : 'muted'} numberOfLines={1}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      {children}
    </View>
  );
}

export function Input({ label, error, style, onFocus, secureTextEntry, ...rest }: TextInputProps & { label: string; error?: string | null }) {
  const { colors } = useTheme();
  const { i18n } = useTranslation();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const notifyFocus = useScreenFocus();
  const [revealed, setRevealed] = useState(false);
  const textRtl = i18n.dir() === 'rtl';
  const layoutRtl = I18nManager.isRTL;
  const align = textRtl ? 'right' : 'left';

  if (!secureTextEntry) {
    return (
      <Field label={label}>
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          {...rest}
          onFocus={(e) => {
            notifyFocus?.(inputRef.current);
            onFocus?.(e);
          }}
          style={[
            styles.input,
            {
              color: colors.ink,
              backgroundColor: colors.raised,
              borderColor: error ? colors.coral : 'transparent',
              textAlign: align,
            },
            rest.multiline && styles.multiline,
            style,
          ]}
        />
        {error ? (
          <AppText variant="caption" tone="coral" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
      </Field>
    );
  }

  const eyeButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => setRevealed((v) => !v)}
      style={{ paddingHorizontal: space.md, justifyContent: 'center' }}
    >
      {revealed ? <EyeOff size={20} color={colors.muted} /> : <Eye size={20} color={colors.muted} />}
    </Pressable>
  );

  return (
    <Field label={label}>
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: colors.raised,
            borderColor: error ? colors.coral : 'transparent',
          },
        ]}
      >
        {!layoutRtl ? eyeButton : null}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          {...rest}
          secureTextEntry={!revealed}
          onFocus={(e) => {
            notifyFocus?.(inputRef.current);
            onFocus?.(e);
          }}
          style={[
            styles.inputInner,
            {
              color: colors.ink,
              textAlign: align,
            },
            style,
          ]}
        />
        {layoutRtl ? eyeButton : null}
      </View>
      {error ? (
        <AppText variant="caption" tone="coral" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </Field>
  );
}

export function Toggle({ label, hint, value, onChange, testID }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1 }}>
        <AppText>{label}</AppText>
        {hint ? (
          <AppText variant="caption" tone="muted">
            {hint}
          </AppText>
        ) : null}
      </View>
      <Switch testID={testID} accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.line }} />
    </View>
  );
}

export function Stepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  max = 1440,
  format = String,
  testID,
  editable = false,
  invalidMessage,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  format?: (v: number) => string;
  testID?: string;
  editable?: boolean;
  invalidMessage?: string;
}) {
  const { colors } = useTheme();
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const [invalid, setInvalid] = useState(false);
  const editingRef = useRef(false);
  /** The value before typing began, and the last one reported while typing. */
  const startRef = useRef(value);
  const sentRef = useRef(value);
  useEffect(() => {
    if (!editingRef.current) setDraft(String(value));
  }, [value]);
  const report = (v: number) => {
    if (v === sentRef.current) return;
    sentRef.current = v;
    onChange(v);
  };
  const parse = (text: string) => {
    const parsed = Number(text);
    return /^\d+$/.test(text) && parsed >= min && parsed <= max ? parsed : null;
  };
  const beginEditing = () => {
    editingRef.current = true;
    startRef.current = value;
    sentRef.current = value;
    setDraft(String(value));
    setInvalid(false);
    setEditing(true);
  };
  // Reported on every keystroke: pressing Save does not blur the field first.
  const type = (text: string) => {
    setDraft(text);
    const parsed = parse(text);
    setInvalid(parsed === null && Number(text) > max);
    report(parsed ?? startRef.current);
  };
  const finishEditing = () => {
    if (!editingRef.current) return;
    editingRef.current = false;
    const parsed = parse(draft);
    setDraft(String(parsed ?? startRef.current));
    setInvalid(parsed === null);
    report(parsed ?? startRef.current);
    setEditing(false);
  };
  const nudge = (by: number) => {
    const next = clamp(value + by);
    startRef.current = next;
    sentRef.current = next;
    setDraft(String(next));
    setInvalid(false);
    onChange(next);
  };
  return (
    <View>
      <View style={styles.toggle}>
        <AppText style={{ flex: 1 }}>{label}</AppText>
        <IconButton icon={Minus} label={`${label} −`} onPress={() => nudge(-step)} testID={testID && `${testID}-down`} />
        {editable && editing ? (
          <TextInput
            testID={testID && `${testID}-input`}
            accessibilityLabel={label}
            autoFocus
            keyboardType="number-pad"
            returnKeyType="done"
            selectTextOnFocus
            value={draft}
            onChangeText={type}
            onSubmitEditing={finishEditing}
            onBlur={finishEditing}
            style={[
              styles.stepValueInput,
              { color: colors.ink, backgroundColor: colors.raised, borderColor: invalid ? colors.coral : colors.line },
            ]}
          />
        ) : editable ? (
          <Pressable
            testID={testID}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${format(value)}`}
            onPress={beginEditing}
            style={styles.stepValue}
          >
            <AppText variant="heading">{format(value)}</AppText>
          </Pressable>
        ) : (
          <AppText variant="heading" style={styles.stepValue} testID={testID}>
            {format(value)}
          </AppText>
        )}
        <IconButton icon={Plus} label={`${label} +`} onPress={() => nudge(step)} testID={testID && `${testID}-up`} />
      </View>
      {editable && invalid && invalidMessage ? (
        <AppText variant="caption" tone="coral" accessibilityLiveRegion="polite">
          {invalidMessage}
        </AppText>
      ) : null}
    </View>
  );
}

/** A date ("YYYY-MM-DD") or time ("HH:mm") chosen with the platform picker. */
export function PickerField({
  label,
  mode,
  value,
  onChange,
  testID,
}: {
  label: string;
  mode: 'date' | 'time';
  value: string | null;
  onChange: (value: string | null) => void;
  testID?: string;
}) {
  const { t, i18n } = useTranslation();
  const { scheme } = useTheme();
  const [open, setOpen] = useState(false);
  const current = new Date();
  const date =
    mode === 'date'
      ? localInstant(value ?? toLocalDate(current), '12:00')
      : localInstant(toLocalDate(current), value ?? '09:00');
  const shown = value
    ? mode === 'date'
      ? formatDate(value, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' })
      : value
    : t('common:notSet');
  return (
    <Field label={label}>
      <View style={styles.pickerRow}>
        <View style={{ flex: 1 }}>
          <Button testID={testID} kind="secondary" label={shown} onPress={() => setOpen(true)} />
        </View>
        {value ? <Button kind="plain" label={t('common:clear')} onPress={() => onChange(null)} /> : null}
      </View>
      {open ? (
        <>
          <DateTimePicker
            testID={testID ? `${testID}-native-picker` : undefined}
            value={date}
            mode={mode}
            is24Hour={true}
            themeVariant={scheme}
            onChange={(event, selected) => {
              if (Platform.OS === 'android') setOpen(false);
              if (event.type !== 'dismissed' && selected) {
                onChange(mode === 'date' ? toLocalDate(selected) : toLocalTime(selected));
              }
            }}
          />
          {Platform.OS === 'ios' ? <Button kind="plain" label={t('common:done')} onPress={() => setOpen(false)} /> : null}
        </>
      ) : null}
    </Field>
  );
}

export function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.week}>
      {[1, 2, 3, 4, 5, 6, 7].map((day) => (
        <Chip
          key={day}
          testID={`weekday-${day}`}
          label={t(`common:weekday.${day}`)}
          selected={value.includes(day)}
          onPress={() => onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day].sort())}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, borderRadius: radius.control, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  icon: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', top: 2, end: 0, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DC2626' },
  countText: { color: '#FFFFFF', fontFamily: fonts.body, fontSize: 11, lineHeight: 14 },
  chip: { minHeight: 36, paddingHorizontal: space.md, borderRadius: radius.pill, justifyContent: 'center' },
  segmented: { flexDirection: 'row', borderRadius: radius.control, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
  input: { minHeight: 48, borderRadius: radius.control, borderWidth: 1, paddingHorizontal: space.md, fontFamily: fonts.body, fontSize: 15 },
  inputRow: { minHeight: 48, borderRadius: radius.control, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  inputInner: { flex: 1, minHeight: 48, paddingHorizontal: space.md, fontFamily: fonts.body, fontSize: 15 },
  multiline: { minHeight: 88, paddingTop: space.md, textAlignVertical: 'top' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
  stepValue: { minWidth: 72, textAlign: 'center' },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  week: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  stepValueInput: { minWidth: 72, minHeight: 40, borderWidth: 1, borderRadius: radius.control, paddingHorizontal: space.xs, fontFamily: fonts.medium, fontSize: 15, textAlign: 'center' },
});
