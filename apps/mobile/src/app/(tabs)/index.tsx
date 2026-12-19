import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { localized, type VenueSummary } from '@venue/shared';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { getCategories, getVenuesByIds, searchVenues } from '@/api/venues';
import { VenueSection } from '@/components/HorizontalList';
import { ErrorState, IconButton, Screen, Text } from '@/components/ui';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { useUserLocation } from '@/hooks/useUserLocation';
import { categoryIcon } from '@/lib/categoryIcon';
import { tap } from '@/lib/haptics';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { radius, TAB_BAR_SPACE } from '@/theme';

function greetingKey(hour: number) {
  if (hour < 12) return 'home.greetingMorning';
  if (hour < 17) return 'home.greetingAfternoon';
  return 'home.greetingEvening';
}

export default function Home() {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { user, profile } = useAuth();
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

  const firstName = profile?.full_name?.split(' ')[0];
  const city = status === 'granted' ? t('home.nearby') : locale === 'ar' ? 'القاهرة' : 'Cairo';

  return (
    <Screen padded={false} refreshing={refreshing} onRefresh={refresh} bottomInset={TAB_BAR_SPACE} contentStyle={{ gap: 30, paddingTop: 8 }}>
      <View style={styles.pad}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/explore')} style={[styles.location, { backgroundColor: colors.fill }]}>
            <Ionicons name="location" size={14} color={colors.accent} />
            <Text variant="caption" style={{ fontWeight: '700' }}>{city}</Text>
            <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
          </Pressable>
          <View style={{ flex: 1 }} />
          {user ? (
            <IconButton icon="notifications-outline" label={t('notifications.title')} onPress={() => router.push('/notifications')} />
          ) : (
            <Pressable accessibilityRole="button" onPress={() => router.push('/auth/sign-in')} hitSlop={8}
              style={[styles.signIn, { backgroundColor: colors.primary }]}>
              <Text variant="caption" style={{ color: colors.onPrimary, fontWeight: '700' }}>{t('common.signIn')}</Text>
            </Pressable>
          )}
        </View>

        <View style={{ gap: 4, marginTop: 22 }}>
          <Text muted style={{ fontWeight: '500' }}>
            {t(greetingKey(new Date().getHours()))}{firstName ? `, ${firstName}` : ''} 👋
          </Text>
          <Text variant="display" accessibilityRole="header">{t('home.heroTitle')}</Text>
        </View>

        <Pressable
          accessibilityRole="search"
          onPress={() => { tap(); router.push('/(tabs)/explore'); }}
          style={({ pressed }) => [styles.search, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
        >
          <Ionicons name="search" size={20} color={colors.text} />
          <Text muted style={{ flex: 1 }} numberOfLines={1}>{t('home.searchPlaceholder')}</Text>
          <View style={[styles.filterBtn, { backgroundColor: colors.primary }]}>
            <Ionicons name="options-outline" size={18} color={colors.onPrimary} />
          </View>
        </Pressable>
      </View>

      {categories.data && categories.data.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cats}>
          {categories.data.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() => { tap(); router.push({ pathname: '/(tabs)/explore', params: { category: c.slug } }); }}
              style={({ pressed }) => [styles.cat, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={[styles.catIcon, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Ionicons name={categoryIcon(c.slug)} size={26} color={colors.accent} />
              </View>
              <Text variant="caption" numberOfLines={1} style={{ fontWeight: '600' }}>
                {localized(c as unknown as Record<string, unknown>, 'name', locale)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <VenueSection variant="hero" title={t('home.featured')} subtitle={t('home.featuredHint')} loading={featured.isLoading}
        data={featured.data?.filter((v) => v.is_featured)} />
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
  pad: { paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36, borderRadius: radius.pill },
  signIn: { paddingHorizontal: 16, height: 36, borderRadius: radius.pill, justifyContent: 'center' },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20, borderWidth: 1,
    borderRadius: radius.pill, paddingStart: 18, paddingEnd: 6, height: 58,
  },
  filterBtn: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  cats: { paddingHorizontal: 20, gap: 14 },
  cat: { alignItems: 'center', gap: 8, width: 72 },
  catIcon: { width: 68, height: 68, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
});
