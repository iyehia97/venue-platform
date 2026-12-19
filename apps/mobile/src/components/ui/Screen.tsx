import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useTheme } from '@/providers/ThemeProvider';

interface Props {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: Edge[];
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: ViewStyle;
  footer?: ReactNode;
  /** Extra bottom space, e.g. for the floating tab bar. */
  bottomInset?: number;
}

export function Screen({ children, scroll = true, padded = true, edges = ['top'], refreshing, onRefresh, contentStyle, footer, bottomInset = 0 }: Props) {
  const { colors } = useTheme();
  const pad = padded ? { paddingHorizontal: 20, paddingTop: 12 } : null;
  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: colors.background }]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[pad, { gap: 20, paddingBottom: 48 + bottomInset }, contentStyle]}
          refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.accent} /> : undefined}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, pad, contentStyle]}>{children}</View>
      )}
      {footer ? (
        <SafeAreaView edges={['bottom']} style={[styles.footer, { borderTopColor: colors.divider, backgroundColor: colors.background }]}>
          {footer}
        </SafeAreaView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6, borderTopWidth: StyleSheet.hairlineWidth },
});
