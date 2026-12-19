import { typography } from '@venue/shared';
import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/providers/ThemeProvider';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'caption' | 'label';

const variants: Record<Variant, TextStyle> = {
  display: { fontSize: typography.sizes.display, fontWeight: '700', lineHeight: typography.sizes.display * 1.2 },
  title: { fontSize: typography.sizes.xxl, fontWeight: '700', lineHeight: typography.sizes.xxl * 1.2 },
  heading: { fontSize: typography.sizes.lg, fontWeight: '600', lineHeight: typography.sizes.lg * 1.3 },
  body: { fontSize: typography.sizes.md, lineHeight: typography.sizes.md * 1.45 },
  caption: { fontSize: typography.sizes.sm, lineHeight: typography.sizes.sm * 1.4 },
  label: { fontSize: typography.sizes.xs, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase' },
};

export function Text({ variant = 'body', muted, style, ...rest }: TextProps & { variant?: Variant; muted?: boolean }) {
  const { colors } = useTheme();
  return (
    <RNText
      {...rest}
      style={[variants[variant], { color: muted ? colors.textMuted : colors.text, textAlign: 'auto', writingDirection: 'auto' }, style]}
    />
  );
}
