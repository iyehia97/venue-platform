import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type ViewStyle } from 'react-native';
import { tap } from '@/lib/haptics';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/theme';
import { Text } from './Text';

type Variant = 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'danger';
type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface Props extends Omit<PressableProps, 'style'> {
  title: string;
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: IconName;
  loading?: boolean;
  style?: ViewStyle;
  full?: boolean;
}

export function Button({ title, variant = 'primary', size = 'md', icon, loading, disabled, style, full, onPress, ...rest }: Props) {
  const { colors } = useTheme();
  const palette: Record<Variant, { bg: string; fg: string; border?: string; pressed: string }> = {
    primary: { bg: colors.primary, fg: colors.onPrimary, pressed: colors.primary },
    accent: { bg: colors.accent, fg: colors.onAccent, pressed: colors.accentPressed },
    secondary: { bg: colors.fill, fg: colors.text, pressed: colors.border },
    outline: { bg: 'transparent', fg: colors.text, border: colors.border, pressed: colors.fill },
    ghost: { bg: 'transparent', fg: colors.accent, pressed: colors.accentSoft },
    danger: { bg: colors.dangerBg, fg: colors.danger, pressed: colors.dangerBg },
  };
  const p = palette[variant];
  const isDisabled = disabled || loading;
  const small = size === 'sm';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(isDisabled), busy: Boolean(loading) }}
      disabled={isDisabled}
      onPress={(e) => {
        tap();
        onPress?.(e);
      }}
      style={({ pressed }) => [
        styles.base,
        small && styles.small,
        {
          backgroundColor: pressed ? p.pressed : p.bg,
          borderColor: p.border ?? 'transparent',
          opacity: isDisabled ? 0.45 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        full && styles.full,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={p.fg} /> : null}
          <Text variant={small ? 'caption' : 'subheading'} style={{ color: p.fg, fontWeight: '700' }} numberOfLines={1}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** Round icon-only button. `glass` is for use on top of photos. */
export function IconButton({
  icon, onPress, label, glass, size = 42, color, badge,
}: { icon: IconName; onPress?: () => void; label: string; glass?: boolean; size?: number; color?: string; badge?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: glass ? colors.glass : colors.card,
          borderWidth: glass ? 0 : StyleSheet.hairlineWidth,
          borderColor: colors.border,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        },
      ]}
    >
      <Ionicons name={icon} size={Math.round(size * 0.48)} color={color ?? (glass ? colors.onImage : colors.text)} />
      {badge ? <View style={[styles.badge, { backgroundColor: colors.accent, borderColor: glass ? 'transparent' : colors.card }]} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 54,
    paddingHorizontal: 22,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { minHeight: 40, paddingHorizontal: 16, borderRadius: radius.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  full: { alignSelf: 'stretch' },
  badge: { position: 'absolute', top: 8, end: 9, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
});
