import { Ionicons } from '@expo/vector-icons';
import { errorMessage } from '@venue/shared';
import { StyleSheet, View } from 'react-native';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { Button } from './Button';
import { Text } from './Text';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function IconBubble({ icon, color, bg }: { icon: IconName; color: string; bg: string }) {
  return (
    <View style={[styles.bubble, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={34} color={color} />
    </View>
  );
}

export function EmptyState({ icon = 'sparkles-outline', title, hint, action }: { icon?: IconName; title: string; hint?: string; action?: { label: string; onPress: () => void } }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <IconBubble icon={icon} color={colors.accent} bg={colors.accentSoft} />
      <Text variant="heading" style={styles.center}>{title}</Text>
      {hint ? <Text muted style={styles.center}>{hint}</Text> : null}
      {action ? <Button title={action.label} variant="primary" onPress={action.onPress} style={{ marginTop: 8 }} /> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <IconBubble icon="cloud-offline-outline" color={colors.danger} bg={colors.dangerBg} />
      <Text style={styles.center}>{errorMessage(error, locale)}</Text>
      {onRetry ? <Button title={t('common.retry')} variant="secondary" icon="refresh" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 48, gap: 12 },
  bubble: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  center: { textAlign: 'center' },
});
