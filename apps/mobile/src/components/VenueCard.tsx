import { Ionicons } from '@expo/vector-icons';
import { formatDistance, localized, localizedText, priceLevelLabel, type VenueSummary } from '@venue/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { tap } from '@/lib/haptics';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { imageScrim, radius } from '@/theme';
import { IconButton, Skeleton, Text } from './ui';

const PLACEHOLDER = require('../../assets/icon.png');

/**
 * - `hero`: tall immersive photo card with text over the image (featured carousel).
 * - `compact`: narrow card for horizontal rails.
 * - `full` (default): full-width card for lists.
 */
export type VenueCardVariant = 'hero' | 'compact' | 'full';

interface Props {
  venue: VenueSummary;
  variant?: VenueCardVariant;
  /** @deprecated use variant="compact" */
  compact?: boolean;
  favorite?: boolean;
  onToggleFavorite?: () => void;
  width?: number;
}

function useMeta(venue: VenueSummary) {
  const { locale } = useI18n();
  const row = venue as unknown as Record<string, unknown>;
  const area = localized(row, 'area_name', locale);
  const category = localized(row, 'category_name', locale);
  const price = priceLevelLabel(venue.price_level);
  const distance = formatDistance(venue.distance_km, locale);
  const name = localizedText(venue, 'name', locale);
  return { area, category, price, distance, name };
}

function RatingPill({ venue, onImage }: { venue: VenueSummary; onImage?: boolean }) {
  const { colors } = useTheme();
  if (venue.rating_count <= 0) return null;
  return (
    <View style={[styles.ratingPill, { backgroundColor: onImage ? 'rgba(255,255,255,0.94)' : colors.fill }]}>
      <Ionicons name="star" size={12} color={colors.star} />
      <Text variant="caption" style={{ fontWeight: '700', fontSize: 12, color: onImage ? '#141416' : colors.text }}>
        {Number(venue.rating_avg).toFixed(1)}
      </Text>
    </View>
  );
}

export function VenueCard({ venue, variant: v, compact, favorite, onToggleFavorite, width }: Props) {
  const variant: VenueCardVariant = v ?? (compact ? 'compact' : 'full');
  const { colors } = useTheme();
  const { category, area, price, distance, name } = useMeta(venue);
  const open = () => { tap(); router.push(`/venue/${venue.id}`); };
  const source = venue.cover_image_url ? { uri: venue.cover_image_url } : PLACEHOLDER;
  const heart = onToggleFavorite ? (
    <View style={styles.heart}>
      <IconButton
        glass
        size={36}
        icon={favorite ? 'heart' : 'heart-outline'}
        color={favorite ? colors.accent : '#fff'}
        label={favorite ? 'Remove from favorites' : 'Add to favorites'}
        onPress={onToggleFavorite}
      />
    </View>
  ) : null;
  const a11y = `${name}, ${category}${venue.rating_count ? `, ${venue.rating_avg} stars` : ''}`;

  if (variant === 'hero') {
    return (
      <View style={{ width: width ?? 300 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={open}
        style={({ pressed }) => [styles.hero, { transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
        <Image source={source} placeholder={PLACEHOLDER} contentFit="cover" transition={250} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
        <LinearGradient colors={imageScrim} locations={[0.35, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.heroTop}>
          <View style={[styles.tag, { backgroundColor: colors.accent }]}>
            <Ionicons name="flash" size={11} color={colors.onAccent} />
            <Text variant="label" style={{ color: colors.onAccent, fontSize: 10 }}>{category}</Text>
          </View>
        </View>
        <View style={styles.heroBody}>
          <Text variant="heading" numberOfLines={2} style={{ color: colors.onImage, fontSize: 22, lineHeight: 28 }}>{name}</Text>
          <View style={styles.metaRow}>
            <RatingPill venue={venue} onImage />
            <Text variant="caption" numberOfLines={1} style={{ color: 'rgba(255,255,255,0.88)', flexShrink: 1 }}>
              {[area, price, distance].filter(Boolean).join('  ·  ')}
            </Text>
          </View>
        </View>
      </Pressable>
      {heart}
      </View>
    );
  }

  const isCompact = variant === 'compact';
  return (
    <View style={isCompact ? { width: width ?? 220 } : undefined}>
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={open}
      style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
      <View style={[styles.imageWrap, { height: isCompact ? 150 : 210, backgroundColor: colors.skeleton }]}>
        <Image source={source} placeholder={PLACEHOLDER} contentFit="cover" transition={250} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
        {venue.is_featured ? (
          <View style={[styles.tag, styles.tagPos, { backgroundColor: colors.accent }]}>
            <Ionicons name="flash" size={11} color={colors.onAccent} />
          </View>
        ) : null}
        {!isCompact ? <View style={styles.ratingPos}><RatingPill venue={venue} onImage /></View> : null}
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text variant={isCompact ? 'subheading' : 'heading'} numberOfLines={1} style={{ flex: 1 }}>{name}</Text>
          {isCompact && venue.rating_count > 0 ? (
            <View style={styles.inlineRating}>
              <Ionicons name="star" size={12} color={colors.star} />
              <Text variant="caption" style={{ fontWeight: '700' }}>{Number(venue.rating_avg).toFixed(1)}</Text>
            </View>
          ) : null}
        </View>
        <Text variant="caption" muted numberOfLines={1}>
          {[category, area, price, distance].filter(Boolean).join('  ·  ')}
        </Text>
      </View>
    </Pressable>
    {heart}
    </View>
  );
}

export function VenueCardSkeleton({ variant = 'full', compact }: { variant?: VenueCardVariant; compact?: boolean }) {
  const v = compact ? 'compact' : variant;
  if (v === 'hero') return <Skeleton width={300} height={290} radius={radius.xl} />;
  return (
    <View style={[{ gap: 10 }, v === 'compact' && { width: 220 }]}>
      <Skeleton height={v === 'compact' ? 150 : 210} radius={radius.lg} />
      <Skeleton width="70%" height={18} />
      <Skeleton width="45%" height={14} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: 290, borderRadius: radius.xl, overflow: 'hidden', justifyContent: 'flex-end' },
  heroTop: { position: 'absolute', top: 14, start: 14 },
  heroBody: { padding: 18, gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill, alignSelf: 'flex-start' },
  tagPos: { position: 'absolute', top: 12, start: 12 },
  heart: { position: 'absolute', top: 12, end: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ratingPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  ratingPos: { position: 'absolute', bottom: 12, start: 12 },
  imageWrap: { borderRadius: radius.lg, overflow: 'hidden' },
  body: { paddingTop: 10, paddingHorizontal: 2, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineRating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
