import { useQuery } from '@tanstack/react-query';
import { spacing } from '@venue/shared';
import { router } from 'expo-router';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { searchVenues } from '@/api/venues';
import { SignInPrompt } from '@/components/SignInPrompt';
import { EmptyState, ErrorState, Text } from '@/components/ui';
import { VenueCard, VenueCardSkeleton } from '@/components/VenueCard';
import { useFavorites } from '@/hooks/useFavorites';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

export default function Favorites() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const favorites = useFavorites();
  // search_venues returns only public venues, so suspended favorites disappear automatically.
  const venues = useQuery({
    queryKey: ['venues', 'all-public'],
    queryFn: () => searchVenues({ limit: 100 }),
    enabled: Boolean(user),
  });

  if (!user) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><SignInPrompt /></SafeAreaView>;
  const list = favorites.ids.map((id) => venues.data?.find((v) => v.id === id)).filter((v) => v !== undefined);
  const loading = favorites.query.isLoading || venues.isLoading;
  const error = favorites.query.error ?? venues.error;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ padding: spacing.lg }}><Text variant="title" accessibilityRole="header">{t('favorites.title')}</Text></View>
      {error ? <ErrorState error={error} onRetry={() => { void favorites.query.refetch(); void venues.refetch(); }} /> : loading ? (
        <View style={{ padding: spacing.lg, gap: spacing.md }}><VenueCardSkeleton /></View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(v) => v.id}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, gap: spacing.lg }}
          ListEmptyComponent={<EmptyState icon="heart-outline" title={t('favorites.empty')} hint={t('favorites.emptyHint')}
            action={{ label: t('tabs.explore'), onPress: () => router.push('/(tabs)/explore') }} />}
          renderItem={({ item }) => <VenueCard venue={item} favorite onToggleFavorite={() => void favorites.toggle(item.id)} />}
        />
      )}
    </SafeAreaView>
  );
}
