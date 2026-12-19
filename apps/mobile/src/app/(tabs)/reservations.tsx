import { useQuery } from '@tanstack/react-query';
import { formatDate, formatTime, radii, reservationTab, spacing, type ReservationTab } from '@venue/shared';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { listMyReservations } from '@/api/reservations';
import { SignInPrompt } from '@/components/SignInPrompt';
import { Chip, EmptyState, ErrorState, Skeleton, StatusBadge, Text } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

const TABS: ReservationTab[] = ['upcoming', 'pending', 'past', 'cancelled', 'rejected'];

export default function Reservations() {
  const { t, locale } = useI18n();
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
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <Text variant="title" accessibilityRole="header">{t('reservations.title')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {TABS.map((k) => (
            <Chip key={k} label={`${t(`reservations.${k}`)}${grouped[k].length ? ` (${grouped[k].length})` : ''}`} selected={tab === k} onPress={() => setTab(k)} />
          ))}
        </ScrollView>
      </View>
      {q.isError ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : q.isLoading ? (
        <View style={{ padding: spacing.lg, gap: spacing.md }}><Skeleton height={90} /><Skeleton height={90} /></View>
      ) : (
        <FlatList
          data={grouped[tab]}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, gap: spacing.md }}
          refreshing={q.isRefetching}
          onRefresh={() => void q.refetch()}
          ListEmptyComponent={<EmptyState icon="calendar-outline" title={t('reservations.empty')} hint={t('reservations.emptyHint')}
            action={{ label: t('tabs.explore'), onPress: () => router.push('/(tabs)/explore') }} />}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => router.push(`/reservation/${item.id}`)}
              style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {item.branches?.cover_image_url ? <Image source={{ uri: item.branches.cover_image_url }} style={styles.thumb} contentFit="cover" /> : null}
              <View style={{ flex: 1, gap: spacing.xs }}>
                <Text style={{ fontWeight: '600' }} numberOfLines={1}>{item.branches?.name}</Text>
                <Text variant="caption" muted>
                  {formatDate(item.reservation_date, locale)} · {formatTime(item.reservation_time, locale)} · {t('common.guests', { count: item.party_size })}
                </Text>
                <View style={styles.meta}>
                  <StatusBadge status={item.status} />
                  <Text variant="caption" muted>{item.reference}</Text>
                </View>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radii.lg, borderWidth: 1 },
  thumb: { width: 72, height: 72, borderRadius: radii.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
