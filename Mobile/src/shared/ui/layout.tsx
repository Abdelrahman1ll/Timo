import { router } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ViewProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { runSync } from '../services/sync';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { AppText, IconButton } from './controls';
import { ScreenFocusContext, type FocusTarget } from './screenFocus';

export function Screen({
  title,
  subtitle,
  back,
  action,
  children,
  testID,
}: {
  title?: string;
  subtitle?: string;
  back?: boolean;
  action?: ReactNode;
  children: ReactNode;
  testID: string;
}) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const [refreshing, setRefreshing] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollOffsetRef = useRef(0);
  const focusedInputRef = useRef<FocusTarget | null>(null);
  const keyboardTopRef = useRef<number | null>(null);

  const ensureVisible = useCallback((target: FocusTarget | null, keyboardTop: number | null) => {
    if (!target || keyboardTop === null) return;
    target.measureInWindow?.((_x, y, _width, height) => {
      if (!height) return;
      const margin = 24;
      const overlap = y + height - (keyboardTop - margin);
      if (overlap > 0) {
        scrollRef.current?.scrollTo({ y: Math.max(0, scrollOffsetRef.current + overlap), animated: true });
      }
    });
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = Keyboard.addListener(showEvent, (event) => {
      const kbHeight = event.endCoordinates.height;
      const kbTop = event.endCoordinates.screenY > 0 ? event.endCoordinates.screenY : Dimensions.get('window').height - kbHeight;
      keyboardTopRef.current = kbTop;
      setKeyboardHeight(kbHeight);
      requestAnimationFrame(() => ensureVisible(focusedInputRef.current, kbTop));
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      keyboardTopRef.current = null;
      setKeyboardHeight(0);
    });
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, [ensureVisible]);

  const registerFocus = useCallback(
    (target: FocusTarget | null) => {
      focusedInputRef.current = target;
      if (keyboardTopRef.current !== null) {
        requestAnimationFrame(() => ensureVisible(target, keyboardTopRef.current));
      }
    },
    [ensureVisible],
  );

  const refresh = async () => {
    setRefreshing(true);
    await runSync();
    setRefreshing(false);
  };
  return (
    <SafeAreaView testID={testID} edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScreenFocusContext.Provider value={registerFocus}>
          <ScrollView
            ref={scrollRef}
            onScroll={(e) => {
              scrollOffsetRef.current = e.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            contentContainerStyle={[styles.content, keyboardHeight > 0 && { paddingBottom: keyboardHeight + 48 }]}
            keyboardShouldPersistTaps="handled"
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          >
            {title ? (
              <View style={styles.header}>
                {back ? (
                  <IconButton icon={i18n.dir() === 'rtl' ? ChevronRight : ChevronLeft} label={t('common:back')} onPress={() => router.back()} testID="back" />
                ) : null}
                <View style={{ flex: 1 }}>
                  <AppText variant="display" accessibilityRole="header">
                    {title}
                  </AppText>
                  {subtitle ? <AppText tone="muted">{subtitle}</AppText> : null}
                </View>
                {action}
              </View>
            ) : null}
            {children}
          </ScrollView>
        </ScreenFocusContext.Provider>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return <View {...rest} style={[styles.card, { backgroundColor: colors.surface }, style]} />;
}

export function Row({ style, ...rest }: ViewProps) {
  return <View {...rest} style={[styles.row, style]} />;
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        {action}
      </Row>
      {children}
    </View>
  );
}

export function ListItem({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  onLongPress,
  selected,
  backgroundColor,
  testID,
}: {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  backgroundColor?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={selected === undefined ? undefined : { selected }}
      disabled={!onPress}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.item, { borderBottomColor: colors.line, backgroundColor, opacity: pressed ? 0.7 : 1 }]}
    >
      {leading}
      <View style={{ flex: 1 }}>
        <AppText variant="heading" numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" tone="muted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 120, gap: space.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  card: { borderRadius: radius.card, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
});
