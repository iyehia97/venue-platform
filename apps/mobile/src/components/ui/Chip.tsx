import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';
import { tap } from '@/lib/haptics';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/theme';
import { Text } from './Text';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Chip({
  label, selected, onPress, disabled, icon, size = 'md',
}: { label: string; selected?: boolean; onPress?: () => void; disabled?: boolean; icon?: IconName; size?: 'md' | 'lg' }) {
  const { colors } = useTheme();
  const fg = selected ? colors.onPrimary : colors.text;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: Boolean(selected), disabled: Boolean(disabled) }}
      onPress={onPress ? () => { tap(); onPress(); } : undefined}
      disabled={disabled}
      style={({ pressed }) => [
        styles.chip,
        size === 'lg' && styles.lg,
        {
          backgroundColor: selected ? colors.primary : colors.fill,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon ? <Ionicons name={icon} size={15} color={fg} /> : null}
      <Text variant="caption" style={{ color: fg, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    minHeight: 36,
  },
  lg: { minHeight: 44, paddingHorizontal: 18 },
});
