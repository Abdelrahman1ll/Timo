import { Check, X, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, type Tone } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { AppText, Button, IconButton } from './controls';

/** An empty screen says what to do next. */
export function Empty({ icon: Icon, message, actionLabel, onAction }: { icon: LucideIcon; message: string; actionLabel?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <Icon size={36} color={colors.muted} />
      <AppText tone="muted" style={{ textAlign: 'center' }}>
        {message}
      </AppText>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} testID="empty-action" /> : null}
    </View>
  );
}

export function Notice({ message, tone = 'sun', actionLabel, onAction, testID }: { message: string; tone?: Tone; actionLabel?: string; onAction?: () => void; testID?: string }) {
  const { colors } = useTheme();
  return (
    <View testID={testID} accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: colors.surface, borderStartColor: colors[tone] }]}>
      <AppText style={{ flex: 1 }}>{message}</AppText>
      {actionLabel && onAction ? <Button kind="plain" label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

export function Progress({ value, tone = 'primary' }: { value: number; tone?: Tone }) {
  const { colors } = useTheme();
  const ratio = Math.max(0, Math.min(1, value));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }} style={[styles.track, { backgroundColor: colors.raised }]}>
      <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: colors[tone] }]} />
    </View>
  );
}

export function CheckCircle({ checked, onPress, label, color, testID, stopPropagation = false }: { checked: boolean; onPress: () => void; label: string; color?: string; testID?: string; stopPropagation?: boolean }) {
  const { colors } = useTheme();
  const accent = color ?? colors.teal;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={(event) => {
        if (stopPropagation) event.stopPropagation();
        onPress();
      }}
      hitSlop={10}
      style={[styles.check, { borderColor: checked ? accent : colors.muted, backgroundColor: checked ? accent : 'transparent' }]}
    >
      {checked ? (
        <Animated.View entering={ZoomIn.duration(180)}>
          <Check size={16} color="#FFFFFF" strokeWidth={3} />
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

export function Sheet({ visible, title, onClose, children, closeDisabled = false }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; closeDisabled?: boolean }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!closeDisabled) onClose();
      }}
    >
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={{ flex: 1 }} onPress={onClose} disabled={closeDisabled} accessibilityLabel={t('common:close')} />
        <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + space.md }]}>
          <View style={styles.sheetHeader}>
            <AppText variant="title" style={{ flex: 1 }}>
              {title}
            </AppText>
            {closeDisabled ? null : <IconButton icon={X} label={t('common:close')} onPress={onClose} testID="sheet-close" />}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.lg, paddingBottom: space.lg }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl, paddingHorizontal: space.lg },
  notice: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.control, borderStartWidth: 4, padding: space.md },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill },
  check: { width: 28, height: 28, borderRadius: radius.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(10,11,30,0.55)' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm },
  sheetHeader: { flexDirection: 'row', alignItems: 'center' },
});
