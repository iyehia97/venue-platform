import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';
import { elevation, radius } from '@/theme';

export function Card({ children, style, flat }: { children: ReactNode; style?: ViewStyle; flat?: boolean }) {
  const { colors, dark } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: dark ? colors.border : 'transparent' },
        !flat && !dark && elevation.card,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: 18, gap: 10, borderWidth: StyleSheet.hairlineWidth },
});
