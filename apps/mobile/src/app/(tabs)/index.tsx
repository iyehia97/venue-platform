import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { localized, radii, spacing, type VenueSummary } from '@venue/shared';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { getCategories, getVenuesByIds, searchVenues } from '@/api/venues';
import { VenueSection } from '@/components/HorizontalList';
import { Chip, ErrorState, Screen, Text } from '@/components/ui';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { useUserLocation } from '@/hooks/useUserLocation';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

export default function Home() {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { coords, status } = useUserLocation();
  const recent = useRecentlyViewed();

  const categories = useQuery({ queryKey: ['categories'], queryFn: getCategories });
  const featured = useQuery({ queryKey: ['venues', 'featured'], queryFn: () => searchVenues({ limit: 30 }) });
  const nearby = useQuery({
    queryKey: ['venues', 'nearby', coords?.lat, coords?.lng],
    queryFn: () => searchVenues({ lat: coords!.lat, lng: coords!.lng, maxDistanceKm: 25, sort: 'nearest', limit: 10 }),
    enabled: Boolean(coords),
  });
  const topRated = useQuery({ queryKey: ['venues', 'rating'], queryFn: () => searchVenues({ sort: 'rating', limit: 10 }) });
  const popular = useQuery({ queryKey: ['venues', 'popular'], queryFn: () => searchVenues({ sort: 'popular', limit: 10 }) });
  const recentVenues = useQuery({
    queryKey: ['venues', 'recent', recent.ids],
    queryFn: async () => {
      const branches = await getVenuesByIds(recent.ids);
      const all = featured.data ?? [];
      return branches.map((b) => all.find((v) => v.id === b.id)).filter((v): v is VenueSummary => Boolean(v));
    },
    enabled: recent.ids.length > 0 && Boolean(featured.data),
  });

  const refreshing = featured.isRefetching;
  const refresh = () => {
    void categories.refetch();
    void featured.refetch();
    void topRated.refetch();
    void popular.refetch();
    void recent.reload();
  };

  if (featured.isError) return <Screen><ErrorState error={featured.error} onRetry={refresh} /></Screen>;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text variant="label" muted>{t('home.yourLocation')}</Text>
          <Text variant="heading">{status === 'granted' ? '📍 ' + t('home.nearby') : locale === 'ar' ? 'القاهرة' : 'Cairo'}</Text>
        </View>
        {user ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('notifications.title')} onPress={() => router.push('/notifications')} hitSlop={8}>
            <Ionicons name="notifications-outline" size={26} color={colors.text} />
          </Pressable>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="search"
        onPress={() => router.push('/(tabs)/explore')}
        style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <Text muted>{t('home.searchPlaceholder')}</Text>
      </Pressable>

      {categories.data && categories.data.length > 0 ? (
        <View>
          <Text variant="heading" style={{ marginBottom: spacing.sm }}>{t('home.categories')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            {categories.data.map((c) => (
              <Chip key={c.id} label={localized(c as unknown as Record<string, unknown>, 'name', locale)}
                onPress={() => router.push({ pathname: '/(tabs)/explore', params: { category: c.slug } })} />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <VenueSection title={t('home.featured')} loading={featured.isLoading} data={featured.data?.filter((v) => v.is_featured)} />
      <VenueSection title={t('home.nearby')} loading={nearby.isLoading && Boolean(coords)} data={nearby.data}
        onSeeAll={() => router.push({ pathname: '/(tabs)/explore', params: { sort: 'nearest' } })} />
      <VenueSection title={t('home.topRated')} loading={topRated.isLoading} data={topRated.data?.filter((v) => v.rating_count > 0)}
        onSeeAll={() => router.push({ pathname: '/(tabs)/explore', params: { sort: 'rating' } })} />
      <VenueSection title={t('home.popular')} loading={popular.isLoading} data={popular.data?.filter((v) => v.popularity_score > 0)}
        onSeeAll={() => router.push({ pathname: '/(tabs)/explore', params: { sort: 'popular' } })} />
      <VenueSection title={t('home.recentlyViewed')} data={recentVenues.data} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radii.md, paddingHorizontal: spacing.lg, minHeight: 50 },
});
