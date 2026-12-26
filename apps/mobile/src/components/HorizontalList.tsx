import { type VenueSummary } from '@venue/shared';
import { router } from 'expo-router';
import { Dimensions, FlatList, View } from 'react-native';
import { useFavorites } from '@/hooks/useFavorites';
import { useAuth } from '@/providers/AuthProvider';
import { SectionHeader } from './ui';
import { VenueCard, VenueCardSkeleton, type VenueCardVariant } from './VenueCard';

const HERO_WIDTH = Math.min(Dimensions.get('window').width - 110, 300);

/** A home-screen rail. Renders nothing when loaded with no data (requirement: hide empty sections). */
export function VenueSection({
  title, subtitle, data, loading, onSeeAll, variant = 'compact',
}: { title: string; subtitle?: string; data?: VenueSummary[]; loading?: boolean; onSeeAll?: () => void; variant?: Exclude<VenueCardVariant, 'full'> }) {
  const favorites = useFavorites();
  const { user } = useAuth();
  if (!loading && (!data || data.length === 0)) return null;
  const hero = variant === 'hero';
  const itemWidth = hero ? HERO_WIDTH : 220;
  return (
    <View>
      <SectionHeader title={title} subtitle={subtitle} onSeeAll={onSeeAll} />
      {loading ? (
        <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: 20, overflow: 'hidden' }}>
          <VenueCardSkeleton variant={variant} />
          <VenueCardSkeleton variant={variant} />
        </View>
      ) : (
        <FlatList
          horizontal
          data={data}
          keyExtractor={(v) => v.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 14, paddingHorizontal: 20 }}
          snapToInterval={itemWidth + 14}
          decelerationRate="fast"
          renderItem={({ item }) => (
            <VenueCard
              variant={variant}
              width={itemWidth}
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
