import { router } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, type ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { runSync } from '../services/sync';
import { radius, space } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { AppText, IconButton } from './controls';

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
  const refresh = async () => {
    setRefreshing(true);
    await runSync();
    setRefreshing(false);
  };
  return (
    <SafeAreaView testID={testID} edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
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
  testID,
}: {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.item, { borderBottomColor: colors.line, opacity: pressed ? 0.7 : 1 }]}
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
