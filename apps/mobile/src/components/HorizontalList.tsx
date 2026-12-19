import { spacing, type VenueSummary } from '@venue/shared';
import { FlatList, View } from 'react-native';
import { useFavorites } from '@/hooks/useFavorites';
import { useAuth } from '@/providers/AuthProvider';
import { router } from 'expo-router';
import { SectionHeader } from './ui';
import { VenueCard, VenueCardSkeleton } from './VenueCard';

/** A home-screen section. Renders nothing when loaded with no data (requirement: hide empty sections). */
export function VenueSection({ title, data, loading, onSeeAll }: { title: string; data?: VenueSummary[]; loading?: boolean; onSeeAll?: () => void }) {
  const favorites = useFavorites();
  const { user } = useAuth();
  if (!loading && (!data || data.length === 0)) return null;
  return (
    <View>
      <SectionHeader title={title} onSeeAll={onSeeAll} />
      {loading ? (
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <VenueCardSkeleton compact />
          <VenueCardSkeleton compact />
        </View>
      ) : (
        <FlatList
          horizontal
          data={data}
          keyExtractor={(v) => v.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.md }}
          renderItem={({ item }) => (
            <VenueCard
              compact
              venue={item}
              favorite={favorites.isFavorite(item.id)}
              onToggleFavorite={() => (user ? void favorites.toggle(item.id) : router.push('/auth/sign-in'))}
            />
          )}
        />
      )}
    </View>
  );
}
