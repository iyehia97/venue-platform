import { statusTone, type ReservationStatus } from '@venue/shared';
import { StyleSheet, View } from 'react-native';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/theme';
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
    neutral: [colors.fill, colors.textMuted],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]} accessibilityLabel={t(`status.${status}`)}>
      <View style={[styles.dot, { backgroundColor: fg }]} />
      <Text variant="caption" style={{ color: fg, fontWeight: '700', fontSize: 12 }}>{t(`status.${status}`)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
