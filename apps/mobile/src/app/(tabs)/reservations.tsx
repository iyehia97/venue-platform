import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { formatDate, formatTime, localizedText, reservationTab, type ReservationTab } from '@venue/shared';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { listMyReservations } from '@/api/reservations';
import { SignInPrompt } from '@/components/SignInPrompt';
import { EmptyState, ErrorState, Segmented, Skeleton, StatusBadge, Text } from '@/components/ui';
import { tap } from '@/lib/haptics';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { radius, TAB_BAR_SPACE } from '@/theme';

const TABS: ReservationTab[] = ['upcoming', 'pending', 'past', 'cancelled', 'rejected'];

export default function Reservations() {
  const { t, locale, rtl } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const [tab, setTab] = useState<ReservationTab>('upcoming');
  const q = useQuery({ queryKey: ['reservations', user?.id], queryFn: listMyReservations, enabled: Boolean(user) });

  useFocusEffect(useCallback(() => { if (user) void q.refetch(); }, [user])); // eslint-disable-line react-hooks/exhaustive-deps

  const data = q.data;
  const grouped = useMemo(() => {
    const now = new Date();
    const out: Record<ReservationTab, NonNullable<typeof data>> = { upcoming: [], pending: [], past: [], cancelled: [], rejected: [] };
    for (const r of data ?? []) out[reservationTab(r.status, new Date(r.starts_at), now)].push(r);
    out.upcoming.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    out.pending.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    return out;
  }, [data]);

  if (!user) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><SignInPrompt /></SafeAreaView>;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.top}>
        <Text variant="title" accessibilityRole="header">{t('reservations.title')}</Text>
        <Segmented
          scroll
          value={tab}
          onChange={setTab}
          options={TABS.map((k) => ({ key: k, label: `${t(`reservations.${k}`)}${grouped[k].length ? `  ${grouped[k].length}` : ''}` }))}
        />
      </View>
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isLoading ? (
        <View style={{ padding: 20, gap: 14 }}><Skeleton height={112} radius={radius.lg} /><Skeleton height={112} radius={radius.lg} /></View>
      ) : (
        <FlatList
          data={grouped[tab]}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: TAB_BAR_SPACE, gap: 14 }}
          refreshing={q.isRefetching}
          onRefresh={() => void q.refetch()}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<EmptyState icon="calendar-outline" title={t('reservations.empty')} hint={t('reservations.emptyHint')}
            action={{ label: t('tabs.explore'), onPress: () => router.push('/(tabs)/explore') }} />}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => { tap(); router.push(`/reservation/${item.id}`); }}
              style={({ pressed }) => [styles.card, { backgroundColor: colors.card, borderColor: colors.border, transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
              <View style={[styles.thumb, { backgroundColor: colors.skeleton }]}>
                {item.branches?.cover_image_url ? <Image source={{ uri: item.branches.cover_image_url }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <StatusBadge status={item.status} />
                <Text variant="subheading" style={{ fontWeight: '700' }} numberOfLines={1}>{item.branches ? localizedText(item.branches, 'name', locale) : ''}</Text>
                <View style={styles.meta}>
                  <Ionicons name="calendar-outline" size={13} color={colors.textMuted} />
                  <Text variant="caption" muted>{formatDate(item.reservation_date, locale)}</Text>
                  <Ionicons name="time-outline" size={13} color={colors.textMuted} />
                  <Text variant="caption" muted>{formatTime(item.reservation_time, locale)}</Text>
                  <Ionicons name="people-outline" size={13} color={colors.textMuted} />
                  <Text variant="caption" muted>{item.party_size}</Text>
                </View>
              </View>
              <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.textMuted} />
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16, gap: 14 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  thumb: { width: 84, height: 96, borderRadius: radius.md, overflow: 'hidden' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
});
