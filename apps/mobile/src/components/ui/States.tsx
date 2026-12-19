import { Ionicons } from '@expo/vector-icons';
import { errorMessage, spacing } from '@venue/shared';
import { StyleSheet, View } from 'react-native';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { Button } from './Button';
import { Text } from './Text';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function EmptyState({ icon = 'sparkles-outline', title, hint, action }: { icon?: IconName; title: string; hint?: string; action?: { label: string; onPress: () => void } }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <Ionicons name={icon} size={44} color={colors.accent} />
      <Text variant="heading" style={styles.center}>{title}</Text>
      {hint ? <Text muted style={styles.center}>{hint}</Text> : null}
      {action ? <Button title={action.label} variant="secondary" onPress={action.onPress} /> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={44} color={colors.danger} />
      <Text style={styles.center}>{errorMessage(error, locale)}</Text>
      {onRetry ? <Button title={t('common.retry')} variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.md },
  center: { textAlign: 'center' },
});
