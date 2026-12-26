import { Platform, StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { fontFamilyFor, normalizeWeight } from '@/theme/fonts';

export type TextVariant = 'display' | 'title' | 'heading' | 'subheading' | 'body' | 'caption' | 'label';

const variants: Record<TextVariant, TextStyle> = {
  display: { fontSize: 32, fontWeight: '800', lineHeight: 38, letterSpacing: -0.8 },
  title: { fontSize: 26, fontWeight: '700', lineHeight: 32, letterSpacing: -0.5 },
  heading: { fontSize: 19, fontWeight: '700', lineHeight: 25, letterSpacing: -0.3 },
  subheading: { fontSize: 16, fontWeight: '600', lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  label: { fontSize: 11, fontWeight: '700', lineHeight: 14, letterSpacing: 1, textTransform: 'uppercase' },
};

interface Props extends TextProps {
  variant?: TextVariant;
  muted?: boolean;
  /** Shortcut for the accent color. */
  accent?: boolean;
}

export function Text({ variant = 'body', muted, accent, style, ...rest }: Props) {
  const { colors } = useTheme();
  const { locale } = useI18n();
  const flat = StyleSheet.flatten([variants[variant], style]) ?? {};
  const { fontWeight, ...without } = flat;
  const ar = locale === 'ar';
  const resolved: TextStyle = {
    ...without,
    fontFamily: flat.fontFamily ?? fontFamilyFor(locale, normalizeWeight(fontWeight)),
    // Letter spacing breaks Arabic joining, and Arabic needs more vertical room.
    ...(ar
      ? { letterSpacing: 0, textTransform: 'none' as const, ...(without.fontSize ? { lineHeight: Math.round(without.fontSize * 1.6) } : null) }
      : null),
  };
  return (
    <RNText
      {...rest}
      style={[
        // Align to the UI's start edge, not the text's own script direction, so English venue
        // names inside the Arabic UI still line up on the right. Native RN flips 'left' in RTL;
        // web does not, so it needs the explicit side.
        { color: muted ? colors.textMuted : accent ? colors.accent : colors.text, textAlign: Platform.OS === 'web' && ar ? 'right' : 'left', writingDirection: 'auto' },
        resolved,
      ]}
    />
  );
}
