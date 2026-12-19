import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { radii, spacing } from '@venue/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getAmenities, getCategories, searchVenues, type VenueSort } from '@/api/venues';
import { FilterSheet, type Filters } from '@/components/explore/FilterSheet';
import { VenueMap } from '@/components/explore/VenueMap';
import { Chip, EmptyState, ErrorState, Text } from '@/components/ui';
import { VenueCard, VenueCardSkeleton } from '@/components/VenueCard';
import { useFavorites } from '@/hooks/useFavorites';
import { useUserLocation } from '@/hooks/useUserLocation';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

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
  const { t } = useI18n();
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
        <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('home.searchPlaceholder')}
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text }]}
            returnKeyType="search"
            accessibilityLabel={t('common.search')}
          />
        </View>
        <View style={styles.row}>
          <Chip label={`${t('explore.filters')}${activeFilterCount ? ` (${activeFilterCount})` : ''}`} selected={activeFilterCount > 0} onPress={() => setShowFilters(true)} />
          <Chip label={t('explore.list')} selected={mode === 'list'} onPress={() => setMode('list')} />
          <Chip label={t('explore.map')} selected={mode === 'map'} onPress={() => setMode('map')} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {SORTS.filter((s) => s.key !== 'nearest' || coords).map((s) => (
            <Chip key={s.key} label={t(s.label)} selected={sort === s.key} onPress={() => setSort(s.key)} />
          ))}
        </ScrollView>
      </View>

      {search.isError ? (
        <ErrorState error={search.error} onRetry={() => void search.refetch()} />
      ) : search.isLoading ? (
        <View style={styles.list}><VenueCardSkeleton /><VenueCardSkeleton /></View>
      ) : mode === 'map' ? (
        <View style={{ flex: 1 }}><VenueMap venues={search.data ?? []} /></View>
      ) : (
        <FlatList
          data={search.data}
          keyExtractor={(v) => v.id}
          contentContainerStyle={styles.list}
          refreshing={search.isRefetching}
          onRefresh={() => void search.refetch()}
          ListHeaderComponent={<Text variant="caption" muted>{t('explore.results', { count: search.data?.length ?? 0 })}</Text>}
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
  top: { padding: spacing.lg, gap: spacing.md },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radii.md, paddingHorizontal: spacing.lg, minHeight: 48 },
  input: { flex: 1, fontSize: 16, minHeight: 48, textAlign: 'auto' },
  row: { flexDirection: 'row', gap: spacing.sm },
  list: { padding: spacing.lg, paddingTop: 0, gap: spacing.lg },
});
