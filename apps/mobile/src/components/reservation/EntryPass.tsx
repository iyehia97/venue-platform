import { formatDate, hasEntryPass, type Reservation } from '@venue/shared';
import { encodeQR } from 'qr';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@/components/ui';
import { useI18n } from '@/providers/I18nProvider';
import { radius } from '@/theme';

// Includes the standard 4-module quiet zone: 29 modules at ~9.5pt each.
const SIZE = 276;
const QUIET_ZONE = 4;

/** QR code the guest shows at the venue. Renders nothing unless the reservation is approved and not over. */
export function EntryPass({ reservation }: { reservation: Reservation }) {
  if (!hasEntryPass(reservation.status, new Date(reservation.ends_at))) return null;
  return <Pass reference={reservation.reference} date={reservation.reservation_date} />;
}

function Pass({ reference, date }: { reference: string; date: string }) {
  const { t, locale } = useI18n();
  const { path, modules } = useMemo(() => {
    const rows = encodeQR(reference, 'raw', { ecc: 'medium', border: QUIET_ZONE });
    let d = '';
    rows.forEach((row, y) => row.forEach((dark, x) => { if (dark) d += `M${x} ${y}h1v1h-1z`; }));
    return { path: d, modules: rows.length };
  }, [reference]);

  return (
    <View style={styles.wrap}>
      <Text variant="subheading" style={{ fontWeight: '700' }}>{t('reservations.entryPass')}</Text>
      {/* Always dark on white, in dark mode too: scanners need the contrast and the quiet zone. */}
      <View style={styles.code} accessible accessibilityRole="image" accessibilityLabel={`${t('reservations.entryPass')} ${reference}`}>
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${modules} ${modules}`}>
          <Path d={path} fill="#000000" />
        </Svg>
      </View>
      <Text variant="caption" muted style={{ textAlign: 'center' }}>
        {t('reservations.entryPassHint', { date: formatDate(date, locale) })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 20 },
  code: { backgroundColor: '#FFFFFF', borderRadius: radius.lg, overflow: 'hidden' },
});
