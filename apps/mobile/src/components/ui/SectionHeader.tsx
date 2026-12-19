import { spacing } from '@venue/shared';
import { Pressable, StyleSheet, View } from 'react-native';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { Text } from './Text';

export function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Text variant="heading" accessibilityRole="header">{title}</Text>
      {onSeeAll ? (
        <Pressable onPress={onSeeAll} accessibilityRole="link" hitSlop={8}>
          <Text variant="caption" style={{ color: colors.primary, fontWeight: '600' }}>{t('common.seeAll')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
});
