import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { formatMoney, formatTime, localized, priceLevelLabel, radii, spacing, type WorkingHours } from '@venue/shared';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Dimensions, FlatList, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getVenueDetails } from '@/api/venues';
import { Button, Card, Chip, ErrorState, Skeleton, Text } from '@/components/ui';
import { ReportReview } from '@/components/venue/ReportReview';
import { useFavorites } from '@/hooks/useFavorites';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

const { width } = Dimensions.get('window');
type Tab = 'about' | 'menu' | 'reviews' | 'policies';
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_AR = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

export default function VenueDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const favorites = useFavorites();
  const { track } = useRecentlyViewed();
  const [tab, setTab] = useState<Tab>('about');
  const q = useQuery({ queryKey: ['venue', id], queryFn: () => getVenueDetails(id!), enabled: Boolean(id) });

  useEffect(() => {
    if (q.data) void track(q.data.branch.id);
  }, [q.data, track]);

  if (q.isError) return <SafeAreaView style={{ flex: 1 }}><ErrorState error={q.error} onRetry={() => void q.refetch()} /></SafeAreaView>;
  if (q.isLoading || !q.data) {
    return (
      <View style={{ gap: spacing.md }}>
        <Skeleton height={300} radius={0} />
        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          <Skeleton width="60%" height={28} />
          <Skeleton width="40%" />
          <Skeleton height={80} />
        </View>
      </View>
    );
  }

  const { branch, images, hours, policy, amenities, menu, reviews } = q.data;
  const gallery = [branch.cover_image_url, ...images.map((i) => i.url)].filter((u): u is string => Boolean(u));
  const category = branch.venue_categories ? localized(branch.venue_categories as unknown as Record<string, unknown>, 'name', locale) : '';
  const fav = favorites.isFavorite(branch.id);
  const acceptsReservations = Boolean(policy?.accepts_reservations);
  const policyText = (field: 'reservation_policy' | 'cancellation_policy') =>
    policy ? localized(policy as unknown as Record<string, unknown>, field, locale) : '';

  const openMaps = () => {
    if (branch.latitude == null || branch.longitude == null) return;
    const label = encodeURIComponent(branch.name);
    const url = Platform.select({
      ios: `maps:0,0?q=${label}@${branch.latitude},${branch.longitude}`,
      default: `geo:0,0?q=${branch.latitude},${branch.longitude}(${label})`,
    });
    void Linking.openURL(url);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={[0]}
        keyExtractor={() => 'content'}
        ListHeaderComponent={
          <FlatList
            horizontal
            pagingEnabled
            data={gallery}
            keyExtractor={(u, i) => `${i}-${u}`}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => <Image source={{ uri: item }} style={{ width, height: 300 }} contentFit="cover" transition={200} />}
          />
        }
        renderItem={() => (
          <View style={styles.body}>
            <View style={styles.titleRow}>
              <View style={{ flex: 1, gap: spacing.xs }}>
                <Text variant="title">{branch.name}</Text>
                <Text muted>{[category, priceLevelLabel(branch.price_level), branch.cuisines.join(', ')].filter(Boolean).join(' · ')}</Text>
                {branch.rating_count > 0 ? (
                  <View style={styles.inline}>
                    <Ionicons name="star" size={16} color={colors.accent} />
                    <Text style={{ fontWeight: '700' }}>{Number(branch.rating_avg).toFixed(1)}</Text>
                    <Text muted>({branch.rating_count})</Text>
                  </View>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={fav ? t('venue.favoriteRemoved') : t('venue.favoriteAdded')}
                onPress={() => (user ? void favorites.toggle(branch.id) : router.push('/auth/sign-in'))}
                hitSlop={10}
              >
                <Ionicons name={fav ? 'heart' : 'heart-outline'} size={28} color={fav ? colors.accent : colors.text} />
              </Pressable>
            </View>

            <View style={styles.tabs}>
              {(['about', 'menu', 'reviews', 'policies'] as Tab[]).map((k) => (
                <Chip key={k} label={t(`venue.${k}`)} selected={tab === k} onPress={() => setTab(k)} />
              ))}
            </View>

            {tab === 'about' ? (
              <View style={{ gap: spacing.lg }}>
                {branch.description ? <Text>{branch.description}</Text> : null}
                {branch.avg_price_per_person ? (
                  <Text muted>{t('venue.priceForTwo', { price: formatMoney(Number(branch.avg_price_per_person), branch.currency_code, locale) })}</Text>
                ) : null}
                {amenities.length ? (
                  <Card>
                    <Text variant="heading">{t('venue.facilities')}</Text>
                    <View style={styles.wrap}>
                      {amenities.map((a) => <Chip key={a.id} label={localized(a as unknown as Record<string, unknown>, 'name', locale)} />)}
                    </View>
                  </Card>
                ) : null}
                {hours.length ? (
                  <Card>
                    <Text variant="heading">{t('venue.hours')}</Text>
                    <HoursTable hours={hours} />
                  </Card>
                ) : null}
                <Card>
                  <Text variant="heading">{t('venue.location')}</Text>
                  {branch.address ? <Text>{branch.address}</Text> : null}
                  <View style={styles.inline}>
                    {branch.latitude != null ? <Button title={t('venue.directions')} variant="secondary" onPress={openMaps} /> : null}
                    {branch.phone ? <Button title={t('venue.call')} variant="secondary" onPress={() => void Linking.openURL(`tel:${branch.phone}`)} /> : null}
                  </View>
                </Card>
              </View>
            ) : null}

            {tab === 'menu' ? (
              menu.length === 0 ? <Text muted>{t('venue.noMenu')}</Text> : (
                <View style={{ gap: spacing.lg }}>
                  {menu.map((c) => (
                    <View key={c.id} style={{ gap: spacing.sm }}>
                      <Text variant="heading">{c.name}</Text>
                      {c.items.map((i) => (
                        <View key={i.id} style={[styles.menuRow, { borderBottomColor: colors.divider }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontWeight: '600' }}>{i.name}</Text>
                            {i.description ? <Text variant="caption" muted>{i.description}</Text> : null}
                          </View>
                          {i.price != null ? <Text style={{ fontWeight: '600' }}>{formatMoney(Number(i.price), branch.currency_code, locale)}</Text> : null}
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              )
            ) : null}

            {tab === 'reviews' ? (
              reviews.length === 0 ? <Text muted>{t('venue.noReviews')}</Text> : (
                <View style={{ gap: spacing.md }}>
                  {reviews.map((r) => (
                    <Card key={r.id}>
                      <View style={styles.inline}>
                        <Text style={{ fontWeight: '600' }}>{r.author_name}</Text>
                        <Text style={{ color: colors.accent }}>{'★'.repeat(r.rating)}</Text>
                        {r.is_sample ? <Chip label={t('common.sampleData')} /> : null}
                      </View>
                      {r.comment ? <Text>{r.comment}</Text> : null}
                      <ReportReview reviewId={r.id} />
                    </Card>
                  ))}
                </View>
              )
            ) : null}

            {tab === 'policies' ? (
              <View style={{ gap: spacing.md }}>
                {policy ? <PolicyLine label={t('venue.partySize', { min: policy.min_party_size, max: policy.max_party_size })} /> : null}
                {branch.dress_code ? <PolicyLine label={`${t('venue.dressCode')}: ${branch.dress_code}`} /> : null}
                {branch.min_age ? <PolicyLine label={t('venue.ageRestriction', { age: branch.min_age })} /> : null}
                {branch.minimum_charge ? (
                  <PolicyLine label={`${t('venue.minimumCharge')}: ${formatMoney(Number(branch.minimum_charge), branch.currency_code, locale)}`} />
                ) : null}
                {policyText('reservation_policy') ? (
                  <Card><Text variant="heading">{t('venue.reservationPolicy')}</Text><Text>{policyText('reservation_policy')}</Text></Card>
                ) : null}
                {policyText('cancellation_policy') ? (
                  <Card><Text variant="heading">{t('venue.cancellationPolicy')}</Text><Text>{policyText('cancellation_policy')}</Text></Card>
                ) : null}
              </View>
            ) : null}
          </View>
        )}
      />
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
        {acceptsReservations ? (
          <Button title={t('venue.reserveNow')} variant="accent" full
            onPress={() => (user ? router.push(`/book/${branch.id}`) : router.push('/auth/sign-in'))} />
        ) : (
          <Text muted style={{ textAlign: 'center' }}>{t('venue.notAcceptingReservations')}</Text>
        )}
      </SafeAreaView>
    </View>
  );
}

function PolicyLine({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.inline}>
      <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
      <Text style={{ flex: 1 }}>{label}</Text>
    </View>
  );
}

function HoursTable({ hours }: { hours: WorkingHours[] }) {
  const { t, locale } = useI18n();
  const days = locale === 'ar' ? DAYS_AR : DAYS_EN;
  return (
    <View style={{ gap: spacing.xs }}>
      {[6, 0, 1, 2, 3, 4, 5].map((d) => {
        const ranges = hours.filter((h) => h.day_of_week === d);
        return (
          <View key={d} style={styles.hoursRow}>
            <Text>{days[d]}</Text>
            <Text muted>
              {ranges.length ? ranges.map((h) => `${formatTime(h.opens_at, locale)} – ${formatTime(h.closes_at, locale)}`).join(', ') : t('venue.closed')}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 120 },
  titleRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  tabs: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  menuRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between' },
  footer: { position: 'absolute', bottom: 0, start: 0, end: 0, padding: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth, borderRadius: radii.sm },
});
