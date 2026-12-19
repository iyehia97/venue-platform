import { radii, spacing, statusTone, type ReservationStatus } from '@venue/shared';
import { StyleSheet, View } from 'react-native';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { Text } from './Text';

export function StatusBadge({ status }: { status: ReservationStatus }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const tone = statusTone[status];
  const map = {
    warning: [colors.warningBg, colors.warning],
    success: [colors.successBg, colors.success],
    danger: [colors.dangerBg, colors.danger],
    info: [colors.infoBg, colors.info],
    neutral: [colors.surface, colors.textMuted],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]} accessibilityLabel={t(`status.${status}`)}>
      <Text variant="caption" style={{ color: fg, fontWeight: '700' }}>{t(`status.${status}`)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.pill },
});
