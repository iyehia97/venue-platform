import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { tap } from '@/lib/haptics';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/theme';
import { Text } from './Text';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Settings-style row with a tinted icon tile. */
export function ListRow({
  icon, label, value, onPress, right, danger, last,
}: { icon: IconName; label: string; value?: string; onPress?: () => void; right?: ReactNode; danger?: boolean; last?: boolean }) {
  const { colors } = useTheme();
  const { rtl } = useI18n();
  const tint = danger ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress ? () => { tap(); onPress(); } : undefined}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.tile, { backgroundColor: danger ? colors.dangerBg : colors.fill }]}>
        <Ionicons name={icon} size={18} color={tint} />
      </View>
      <View style={[styles.body, !last && { borderBottomColor: colors.divider, borderBottomWidth: StyleSheet.hairlineWidth }]}>
        <Text style={{ flex: 1, color: tint, fontWeight: '500' }}>{label}</Text>
        {value ? <Text variant="caption" muted>{value}</Text> : null}
        {right ?? (onPress ? <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.textMuted} /> : null)}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  tile: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch' },
});
