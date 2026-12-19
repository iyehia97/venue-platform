import { Ionicons } from '@expo/vector-icons';
import { formatDistance, localized, priceLevelLabel, radii, spacing, type VenueSummary } from '@venue/shared';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { Skeleton, Text } from './ui';

const PLACEHOLDER = require('../../assets/icon.png');

interface Props {
  venue: VenueSummary;
  compact?: boolean;
  favorite?: boolean;
  onToggleFavorite?: () => void;
}

export function VenueCard({ venue, compact, favorite, onToggleFavorite }: Props) {
  const { colors } = useTheme();
  const { locale } = useI18n();
  const area = localized(venue as unknown as Record<string, unknown>, 'area_name', locale);
  const category = localized(venue as unknown as Record<string, unknown>, 'category_name', locale);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${venue.name}, ${category}, ${venue.rating_avg} stars`}
      onPress={() => router.push(`/venue/${venue.id}`)}
      style={({ pressed }) => [styles.card, compact && styles.compact, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.9 : 1 }]}
    >
      <View>
        <Image
          source={venue.cover_image_url ? { uri: venue.cover_image_url } : PLACEHOLDER}
          placeholder={PLACEHOLDER}
          contentFit="cover"
          transition={200}
          style={[styles.image, compact && styles.imageCompact]}
          accessibilityIgnoresInvertColors
        />
        {venue.is_featured ? (
          <View style={[styles.featured, { backgroundColor: colors.accent }]}>
            <Text variant="label" style={{ color: colors.onAccent }}>★</Text>
          </View>
        ) : null}
        {onToggleFavorite ? (
          <Pressable
            onPress={onToggleFavorite}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={favorite ? 'Remove from favorites' : 'Add to favorites'}
            style={[styles.heart, { backgroundColor: colors.overlay }]}
          >
            <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={20} color={favorite ? colors.accent : '#fff'} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text variant="heading" numberOfLines={1}>{venue.name}</Text>
        <Text variant="caption" muted numberOfLines={1}>
          {[category, area, priceLevelLabel(venue.price_level), formatDistance(venue.distance_km, locale)].filter(Boolean).join(' · ')}
        </Text>
        {venue.rating_count > 0 ? (
          <View style={styles.rating}>
            <Ionicons name="star" size={14} color={colors.accent} />
            <Text variant="caption" style={{ fontWeight: '600' }}>{Number(venue.rating_avg).toFixed(1)}</Text>
            <Text variant="caption" muted>({venue.rating_count})</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export function VenueCardSkeleton({ compact }: { compact?: boolean }) {
  return (
    <View style={[styles.card, compact && styles.compact, { gap: spacing.sm, borderWidth: 0 }]}>
      <Skeleton height={compact ? 120 : 180} radius={radii.lg} />
      <Skeleton width="70%" height={18} />
      <Skeleton width="45%" height={14} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.lg, overflow: 'hidden', borderWidth: 1 },
  compact: { width: 240 },
  image: { width: '100%', height: 180 },
  imageCompact: { height: 130 },
  body: { padding: spacing.md, gap: spacing.xs },
  rating: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  featured: { position: 'absolute', top: spacing.sm, start: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radii.sm },
  heart: { position: 'absolute', top: spacing.sm, end: spacing.sm, padding: spacing.xs, borderRadius: radii.pill },
});
