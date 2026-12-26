import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { localized } from '@venue/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getAmenities, getCategories, searchVenues, type VenueSort } from '@/api/venues';
import { FilterSheet, type Filters } from '@/components/explore/FilterSheet';
import { VenueMap } from '@/components/explore/VenueMap';
import { Chip, EmptyState, ErrorState, Text } from '@/components/ui';
import { VenueCard, VenueCardSkeleton } from '@/components/VenueCard';
import { useFavorites } from '@/hooks/useFavorites';
import { useUserLocation } from '@/hooks/useUserLocation';
import { categoryIcon } from '@/lib/categoryIcon';
import { tap } from '@/lib/haptics';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { radius, TAB_BAR_SPACE } from '@/theme';
import { fontFamilyFor } from '@/theme/fonts';

const SORTS: { key: VenueSort; label: string }[] = [
  { key: 'recommended', label: 'explore.sortRecommended' },
  { key: 'nearest', label: 'explore.sortNearest' },
  { key: 'rating', label: 'explore.sortRating' },
  { key: 'popular', label: 'explore.sortPopular' },
  { key: 'price_asc', label: 'explore.sortPriceAsc' },
  { key: 'price_desc', label: 'explore.sortPriceDesc' },
];

function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export default function Explore() {
  const params = useLocalSearchParams<{ category?: string; sort?: VenueSort }>();
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const favorites = useFavorites();
  const { coords } = useUserLocation();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<VenueSort>(params.sort ?? 'recommended');
  const [filters, setFilters] = useState<Filters>(params.category ? { categorySlug: params.category } : {});
  const [showFilters, setShowFilters] = useState(false);
  const [mode, setMode] = useState<'list' | 'map'>('list');

  // Apply new deep-link params (e.g. tapping a category on Home) during render.
  const paramKey = `${params.category ?? ''}|${params.sort ?? ''}`;
  const [seenParams, setSeenParams] = useState(paramKey);
  if (paramKey !== seenParams) {
    setSeenParams(paramKey);
    if (params.category) setFilters((f) => ({ ...f, categorySlug: params.category }));
    if (params.sort) setSort(params.sort);
  }

  const q = useDebounced(query);
  const categories = useQuery({ queryKey: ['categories'], queryFn: getCategories });
  const amenities = useQuery({ queryKey: ['amenities'], queryFn: getAmenities });
  const search = useQuery({
    queryKey: ['search', q, sort, filters, coords?.lat, coords?.lng],
    queryFn: () => searchVenues({ ...filters, query: q, sort: sort === 'nearest' && !coords ? 'recommended' : sort, lat: coords?.lat, lng: coords?.lng, limit: 50 }),
  });

  const activeFilterCount = useMemo(
    () => Object.values(filters).filter((v) => v !== undefined && !(Array.isArray(v) && v.length === 0)).length,
    [filters],
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.top}>
        <View style={styles.titleRow}>
          <Text variant="title" accessibilityRole="header" style={{ flex: 1 }}>{t('explore.title')}</Text>
          <View style={[styles.toggle, { backgroundColor: colors.fill }]}>
            {(['list', 'map'] as const).map((m) => (
              <Pressable key={m} accessibilityRole="button" accessibilityLabel={t(`explore.${m}`)} accessibilityState={{ selected: mode === m }}
                onPress={() => { tap(); setMode(m); }}
                style={[styles.toggleBtn, mode === m && { backgroundColor: colors.card }]}>
                <Ionicons name={m === 'list' ? 'list' : 'map'} size={17} color={mode === m ? colors.text : colors.textMuted} />
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.searchRow}>
          <View style={[styles.search, { backgroundColor: colors.fill }]}>
            <Ionicons name="search" size={19} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('home.searchPlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.text, fontFamily: fontFamilyFor(locale, '500'), textAlign: Platform.OS === 'web' && locale === 'ar' ? 'right' : 'left' }]}
              returnKeyType="search"
              accessibilityLabel={t('common.search')}
            />
            {query ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('explore.filters')} onPress={() => { tap(); setShowFilters(true); }}
            style={[styles.filterBtn, { backgroundColor: activeFilterCount ? colors.accent : colors.primary }]}>
            <Ionicons name="options-outline" size={20} color={activeFilterCount ? colors.onAccent : colors.onPrimary} />
            {activeFilterCount ? (
              <View style={[styles.count, { backgroundColor: colors.card }]}>
                <Text variant="caption" style={{ fontSize: 10, lineHeight: 13, fontWeight: '800', color: colors.text }}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {(categories.data ?? []).map((c) => {
            const selected = filters.categorySlug === c.slug;
            return (
              <Chip key={c.id} icon={categoryIcon(c.slug)} label={localized(c as unknown as Record<string, unknown>, 'name', locale)} selected={selected}
                onPress={() => setFilters((f) => ({ ...f, categorySlug: selected ? undefined : c.slug }))} />
            );
          })}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, { paddingTop: 0 }]}>
          {SORTS.filter((s) => s.key !== 'nearest' || coords).map((s) => (
            <Pressable key={s.key} accessibilityRole="button" accessibilityState={{ selected: sort === s.key }} onPress={() => { tap(); setSort(s.key); }}
              style={[styles.sort, { borderBottomColor: sort === s.key ? colors.accent : 'transparent' }]}>
              <Text variant="caption" style={{ fontWeight: sort === s.key ? '700' : '500', color: sort === s.key ? colors.text : colors.textMuted }}>
                {t(s.label)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {search.isError ? (
        <ErrorState error={search.error} onRetry={() => void search.refetch()} />
      ) : search.isLoading ? (
        <View style={styles.list}><VenueCardSkeleton /><VenueCardSkeleton /></View>
      ) : mode === 'map' ? (
        <View style={{ flex: 1, marginBottom: TAB_BAR_SPACE - 20, marginHorizontal: 16, borderRadius: radius.lg, overflow: 'hidden' }}>
          <VenueMap venues={search.data ?? []} />
        </View>
      ) : (
        <FlatList
          data={search.data}
          keyExtractor={(v) => v.id}
          contentContainerStyle={[styles.list, { paddingBottom: TAB_BAR_SPACE }]}
          refreshing={search.isRefetching}
          onRefresh={() => void search.refetch()}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={<Text variant="caption" muted style={{ fontWeight: '600' }}>{t('explore.results', { count: search.data?.length ?? 0 })}</Text>}
          ListEmptyComponent={
            <EmptyState icon="search-outline" title={t('explore.noResults')} hint={t('explore.noResultsHint')}
              action={activeFilterCount ? { label: t('explore.clearFilters'), onPress: () => setFilters({}) } : undefined} />
          }
          renderItem={({ item }) => (
            <VenueCard venue={item} favorite={favorites.isFavorite(item.id)}
              onToggleFavorite={() => (user ? void favorites.toggle(item.id) : router.push('/auth/sign-in'))} />
          )}
        />
      )}

      <FilterSheet
        visible={showFilters}
        value={filters}
        onChange={setFilters}
        onClose={() => setShowFilters(false)}
        categories={categories.data ?? []}
        amenities={amenities.data ?? []}
        hasLocation={Boolean(coords)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 20, paddingTop: 8, gap: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  toggle: { flexDirection: 'row', padding: 3, borderRadius: radius.pill },
  toggleBtn: { width: 40, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  searchRow: { flexDirection: 'row', gap: 10 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.pill, paddingHorizontal: 16, height: 52 },
  input: { flex: 1, fontSize: 15, height: 52 },
  filterBtn: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', top: 4, end: 4, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingVertical: 14 },
  sort: { paddingVertical: 6, borderBottomWidth: 2, marginEnd: 10 },
  list: { paddingHorizontal: 20, paddingTop: 4, gap: 24 },
});
