import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/theme';
import { fontFamilyFor } from '@/theme/fonts';
import { Text } from './Text';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface Props extends TextInputProps {
  label?: string;
  error?: string;
  icon?: IconName;
}

export function Input({ label, error, icon, style, onFocus, onBlur, ...rest }: Props) {
  const { colors } = useTheme();
  const { locale } = useI18n();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      {label ? <Text variant="caption" muted style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.field,
          { backgroundColor: colors.fill, borderColor: error ? colors.danger : focused ? colors.text : 'transparent' },
        ]}
      >
        {icon ? <Ionicons name={icon} size={18} color={colors.textMuted} /> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={label}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          style={[
            styles.input,
            { color: colors.text, fontFamily: fontFamilyFor(locale, '500'), textAlign: Platform.OS === 'web' && locale === 'ar' ? 'right' : 'left' },
            style,
          ]}
          {...rest}
        />
      </View>
      {error ? <Text variant="caption" style={{ color: colors.danger }}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontWeight: '600' },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: 16,
  },
  input: { flex: 1, minHeight: 50, fontSize: 15 },
});
