import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { formatMoney, formatTime, localized, localizedList, localizedText, openStatus, priceLevelLabel, type WorkingHours } from '@venue/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Dimensions, FlatList, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { getVenueDetails } from '@/api/venues';
import { Button, Chip, ErrorState, IconButton, Segmented, Skeleton, Text } from '@/components/ui';
import { ReportReview } from '@/components/venue/ReportReview';
import { useFavorites } from '@/hooks/useFavorites';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/theme';

const { width } = Dimensions.get('window');
const HERO_HEIGHT = 420;
type Tab = 'about' | 'menu' | 'reviews' | 'policies';
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYS_AR = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)');
}

export default function VenueDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale, rtl } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const favorites = useFavorites();
  const { track } = useRecentlyViewed();
  const [tab, setTab] = useState<Tab>('about');
  const [page, setPage] = useState(0);
  const q = useQuery({ queryKey: ['venue', id], queryFn: () => getVenueDetails(id!), enabled: Boolean(id) });

  useEffect(() => {
    if (q.data) void track(q.data.branch.id);
  }, [q.data, track]);

  const backButton = (
    <View style={[styles.topBar, { top: insets.top + 6 }]}>
      <IconButton glass icon={rtl ? 'chevron-forward' : 'chevron-back'} label={t('common.back')} onPress={goBack} />
    </View>
  );

  if (q.isError) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ padding: 16 }}><IconButton icon={rtl ? 'chevron-forward' : 'chevron-back'} label={t('common.back')} onPress={goBack} /></View>
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </SafeAreaView>
    );
  }
  if (q.isLoading || !q.data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Skeleton height={HERO_HEIGHT} radius={0} />
        <View style={{ padding: 20, gap: 14 }}>
          <Skeleton width="65%" height={30} />
          <Skeleton width="40%" />
          <Skeleton height={76} radius={radius.lg} />
          <Skeleton height={120} radius={radius.lg} />
        </View>
        {backButton}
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
  const price = priceLevelLabel(branch.price_level);
  const name = localizedText(branch, 'name', locale);
  const address = localizedText(branch, 'address', locale);
  const description = localizedText(branch, 'description', locale);
  const dressCode = localizedText(branch, 'dress_code', locale);
  const cuisines = localizedList(branch, 'cuisines', locale);

  const openMaps = () => {
    if (branch.latitude == null || branch.longitude == null) return;
    const label = encodeURIComponent(branch.name);
    const url = Platform.select({
      ios: `maps:0,0?q=${label}@${branch.latitude},${branch.longitude}`,
      default: `geo:0,0?q=${branch.latitude},${branch.longitude}(${label})`,
    });
    void Linking.openURL(url);
  };

  const actions = [
    branch.latitude != null ? { icon: 'navigate' as const, label: t('venue.directions'), onPress: openMaps } : null,
    branch.phone ? { icon: 'call' as const, label: t('venue.call'), onPress: () => void Linking.openURL(`tel:${branch.phone}`) } : null,
    menu.length ? { icon: 'book' as const, label: t('venue.menu'), onPress: () => setTab('menu') } : null,
    { icon: 'star' as const, label: t('venue.reviews'), onPress: () => setTab('reviews') },
  ].filter((a): a is NonNullable<typeof a> => Boolean(a));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 }}>
        <View style={{ height: HERO_HEIGHT }}>
          {gallery.length ? (
            <FlatList
              horizontal
              pagingEnabled
              data={gallery}
              keyExtractor={(u, i) => `${i}-${u}`}
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setPage(Math.round(Math.abs(e.nativeEvent.contentOffset.x) / width))}
              renderItem={({ item }) => <Image source={{ uri: item }} style={{ width, height: HERO_HEIGHT }} contentFit="cover" transition={250} />}
            />
          ) : <View style={{ flex: 1, backgroundColor: colors.skeleton }} />}
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0)']} style={[styles.scrimTop, { height: insets.top + 90 }]} />
          {gallery.length > 1 ? (
            <View style={styles.dots} pointerEvents="none">
              {gallery.map((g, i) => (
                <View key={`${i}-${g}`} style={[styles.dot, { width: i === page ? 18 : 6, backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.55)' }]} />
              ))}
            </View>
          ) : null}
        </View>

        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <View style={{ gap: 8 }}>
            <View style={styles.inline}>
              {category ? (
                <View style={[styles.tag, { backgroundColor: colors.accentSoft }]}>
                  <Text variant="label" style={{ color: colors.accent }}>{category}</Text>
                </View>
              ) : null}
              {cuisines.length ? <Text variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>{cuisines.join(' · ')}</Text> : null}
            </View>
            <Text variant="display" style={{ fontSize: 30, lineHeight: 36 }}>{name}</Text>
            {address ? (
              <View style={styles.inline}>
                <Ionicons name="location-outline" size={15} color={colors.textMuted} />
                <Text variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>{address}</Text>
              </View>
            ) : null}
            <OpenBadge hours={hours} timezone={branch.timezone} />
          </View>

          <View style={[styles.stats, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Stat
              top={branch.rating_count > 0 ? Number(branch.rating_avg).toFixed(1) : '–'}
              icon="star"
              bottom={branch.rating_count > 0 ? t('venue.reviewsCount', { count: branch.rating_count }) : t('venue.noReviews')}
            />
            <View style={[styles.statDivider, { backgroundColor: colors.divider }]} />
            <Stat top={price || '–'} bottom={t('explore.filterPrice')} />
            {branch.avg_price_per_person ? (
              <>
                <View style={[styles.statDivider, { backgroundColor: colors.divider }]} />
                <Stat top={formatMoney(Number(branch.avg_price_per_person), branch.currency_code, locale)} bottom={t('venue.perPerson')} />
              </>
            ) : null}
          </View>

          <View style={styles.actions}>
            {actions.map((a) => (
              <Pressable key={a.label} accessibilityRole="button" onPress={a.onPress} style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
                <View style={[styles.actionIcon, { backgroundColor: colors.fill }]}>
                  <Ionicons name={a.icon} size={20} color={colors.text} />
                </View>
                <Text variant="caption" style={{ fontWeight: '600' }} numberOfLines={1}>{a.label}</Text>
              </Pressable>
            ))}
          </View>

          <Segmented
            value={tab}
            onChange={setTab}
            options={(['about', 'menu', 'reviews', 'policies'] as Tab[]).map((k) => ({ key: k, label: t(`venue.${k}`) }))}
          />

          {tab === 'about' ? (
            <View style={{ gap: 26 }}>
              {description ? <Text style={{ lineHeight: 24 }}>{description}</Text> : null}
              {amenities.length ? (
                <Block title={t('venue.facilities')}>
                  <View style={styles.wrap}>
                    {amenities.map((a) => <Chip key={a.id} icon="checkmark" label={localized(a as unknown as Record<string, unknown>, 'name', locale)} />)}
                  </View>
                </Block>
              ) : null}
              {hours.length ? (
                <Block title={t('venue.hours')}>
                  <HoursTable hours={hours} />
                </Block>
              ) : null}
            </View>
          ) : null}

          {tab === 'menu' ? (
            menu.length === 0 ? <Text muted>{t('venue.noMenu')}</Text> : (
              <View style={{ gap: 26 }}>
                {menu.map((c) => (
                  <Block key={c.id} title={c.name}>
                    <View>
                      {c.items.map((i, idx) => (
                        <View key={i.id} style={[styles.menuRow, idx < c.items.length - 1 && { borderBottomColor: colors.divider, borderBottomWidth: StyleSheet.hairlineWidth }]}>
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text variant="subheading">{i.name}</Text>
                            {i.description ? <Text variant="caption" muted>{i.description}</Text> : null}
                          </View>
                          {i.price != null ? <Text style={{ fontWeight: '700' }}>{formatMoney(Number(i.price), branch.currency_code, locale)}</Text> : null}
                        </View>
                      ))}
                    </View>
                  </Block>
                ))}
              </View>
            )
          ) : null}

          {tab === 'reviews' ? (
            reviews.length === 0 ? <Text muted>{t('venue.noReviews')}</Text> : (
              <View style={{ gap: 12 }}>
                {reviews.map((r) => (
                  <View key={r.id} style={[styles.review, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.inline}>
                      <View style={[styles.avatar, { backgroundColor: colors.fill }]}>
                        <Text style={{ fontWeight: '700' }}>{(r.author_name ?? '?').slice(0, 1).toUpperCase()}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: '700' }}>{r.author_name}</Text>
                        <View style={styles.stars}>
                          {[1, 2, 3, 4, 5].map((n) => <Ionicons key={n} name={n <= r.rating ? 'star' : 'star-outline'} size={12} color={colors.star} />)}
                        </View>
                      </View>
                      {r.is_sample ? <Chip label={t('common.sampleData')} /> : null}
                    </View>
                    {r.comment ? <Text>{r.comment}</Text> : null}
                    <ReportReview reviewId={r.id} />
                  </View>
                ))}
              </View>
            )
          ) : null}

          {tab === 'policies' ? (
            <View style={{ gap: 12 }}>
              {policy ? <PolicyLine icon="people-outline" label={t('venue.partySize', { min: policy.min_party_size, max: policy.max_party_size })} /> : null}
              {dressCode ? <PolicyLine icon="shirt-outline" label={`${t('venue.dressCode')}: ${dressCode}`} /> : null}
              {branch.min_age ? <PolicyLine icon="id-card-outline" label={t('venue.ageRestriction', { age: branch.min_age })} /> : null}
              {branch.minimum_charge ? (
                <PolicyLine icon="cash-outline" label={`${t('venue.minimumCharge')}: ${formatMoney(Number(branch.minimum_charge), branch.currency_code, locale)}`} />
              ) : null}
              {policyText('reservation_policy') ? (
                <Block title={t('venue.reservationPolicy')}><Text muted>{policyText('reservation_policy')}</Text></Block>
              ) : null}
              {policyText('cancellation_policy') ? (
                <Block title={t('venue.cancellationPolicy')}><Text muted>{policyText('cancellation_policy')}</Text></Block>
              ) : null}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.topBar, { top: insets.top + 6 }]}>
        <IconButton glass icon={rtl ? 'chevron-forward' : 'chevron-back'} label={t('common.back')} onPress={goBack} />
        <View style={{ flex: 1 }} />
        <IconButton
          glass
          icon={fav ? 'heart' : 'heart-outline'}
          color={fav ? colors.accent : '#fff'}
          label={fav ? t('venue.favoriteRemoved') : t('venue.favoriteAdded')}
          onPress={() => (user ? void favorites.toggle(branch.id) : router.push('/auth/sign-in'))}
        />
      </View>

      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderTopColor: colors.divider, backgroundColor: colors.background }]}>
        {acceptsReservations ? (
          <View style={styles.footerRow}>
            <View style={{ flex: 1 }}>
              {policy ? <Text variant="caption" muted>{t('booking.partyHint', { min: policy.min_party_size, max: policy.max_party_size })}</Text> : null}
              <Text style={{ fontWeight: '700' }} numberOfLines={1}>{name}</Text>
            </View>
            <Button title={t('venue.reserveNow')} variant="accent" icon="calendar"
              onPress={() => (user ? router.push(`/book/${branch.id}`) : router.push('/auth/sign-in'))} />
          </View>
        ) : (
          <Text muted style={{ textAlign: 'center', paddingVertical: 8 }}>{t('venue.notAcceptingReservations')}</Text>
        )}
      </SafeAreaView>
    </View>
  );
}

function OpenBadge({ hours, timezone }: { hours: WorkingHours[]; timezone: string }) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const s = openStatus(hours, timezone);
  if (!s) return null;
  const [fg, bg] = s.open ? [colors.success, colors.successBg] : [colors.danger, colors.dangerBg];
  const detail = s.open
    ? t('venue.openUntil', { time: formatTime(s.closesAt, locale) })
    : s.opensAt ? `${t('venue.closedNow')} · ${t('venue.opensAt', { time: formatTime(s.opensAt, locale) })}` : t('venue.closedNow');
  return (
    <View style={[styles.openBadge, { backgroundColor: bg }]}>
      <View style={[styles.openDot, { backgroundColor: fg }]} />
      <Text variant="caption" style={{ color: fg, fontWeight: '700' }}>{detail}</Text>
    </View>
  );
}

function Stat({ top, bottom, icon }: { top: string; bottom: string; icon?: 'star' }) {
  const { colors } = useTheme();
  return (
    <View style={styles.stat}>
      <View style={styles.inline}>
        {icon ? <Ionicons name={icon} size={15} color={colors.star} /> : null}
        <Text variant="subheading" style={{ fontWeight: '800' }} numberOfLines={1}>{top}</Text>
      </View>
      <Text variant="caption" muted numberOfLines={1} style={{ fontSize: 12 }}>{bottom}</Text>
    </View>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <Text variant="heading">{title}</Text>
      {children}
    </View>
  );
}

function PolicyLine({ label, icon }: { label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.policy, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.policyIcon, { backgroundColor: colors.fill }]}>
        <Ionicons name={icon} size={18} color={colors.text} />
      </View>
      <Text style={{ flex: 1, fontWeight: '500' }}>{label}</Text>
    </View>
  );
}

function HoursTable({ hours }: { hours: WorkingHours[] }) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const days = locale === 'ar' ? DAYS_AR : DAYS_EN;
  const today = new Date().getDay();
  return (
    <View style={[styles.hours, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {[6, 0, 1, 2, 3, 4, 5].map((d) => {
        const ranges = hours.filter((h) => h.day_of_week === d);
        const isToday = d === today;
        return (
          <View key={d} style={styles.hoursRow}>
            <Text style={{ fontWeight: isToday ? '700' : '400', color: isToday ? colors.accent : colors.text }}>{days[d]}</Text>
            <Text muted={!isToday} style={isToday ? { fontWeight: '700' } : undefined}>
              {ranges.length ? ranges.map((h) => `${formatTime(h.opens_at, locale)} – ${formatTime(h.closes_at, locale)}`).join(', ') : t('venue.closed')}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { position: 'absolute', start: 16, end: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  scrimTop: { position: 'absolute', top: 0, start: 0, end: 0 },
  dots: { position: 'absolute', bottom: 40, alignSelf: 'center', flexDirection: 'row', gap: 5 },
  dot: { height: 6, borderRadius: 3 },
  sheet: { marginTop: -28, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: 20, paddingTop: 24, gap: 24 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  openBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, marginTop: 2 },
  openDot: { width: 7, height: 7, borderRadius: 4 },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  stats: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 14 },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 6 },
  statDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  actions: { flexDirection: 'row', justifyContent: 'space-around' },
  action: { alignItems: 'center', gap: 6, width: 76 },
  actionIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  menuRow: { flexDirection: 'row', gap: 12, paddingVertical: 14 },
  review: { padding: 16, borderRadius: radius.lg, gap: 10, borderWidth: StyleSheet.hairlineWidth },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  stars: { flexDirection: 'row', gap: 2, marginTop: 2 },
  policy: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  policyIcon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  hours: { borderRadius: radius.lg, padding: 16, gap: 10, borderWidth: StyleSheet.hairlineWidth },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between' },
  footer: { position: 'absolute', bottom: 0, start: 0, end: 0, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 6 },
});
