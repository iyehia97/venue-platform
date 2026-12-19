import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { Text } from './Text';

export function SectionHeader({ title, subtitle, onSeeAll }: { title: string; subtitle?: string; onSeeAll?: () => void }) {
  const { t, rtl } = useI18n();
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text variant="heading" accessibilityRole="header">{title}</Text>
        {subtitle ? <Text variant="caption" muted>{subtitle}</Text> : null}
      </View>
      {onSeeAll ? (
        <Pressable onPress={onSeeAll} accessibilityRole="link" hitSlop={10} style={styles.link}>
          <Text variant="caption" style={{ color: colors.text, fontWeight: '700' }}>{t('common.seeAll')}</Text>
          <Ionicons name={rtl ? 'arrow-back' : 'arrow-forward'} size={14} color={colors.text} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12, paddingHorizontal: 20, gap: 12 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 2 },
});
