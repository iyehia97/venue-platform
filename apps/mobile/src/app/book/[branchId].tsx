import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addDays, errorMessage, formatDate, formatTime, intlLocale, localized, localizedText, reservationRequestSchema,
  todayInTimezone, type SeatingPreference,
} from '@venue/shared';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { createReservation } from '@/api/reservations';
import { getAvailableSlots, getVenueDetails } from '@/api/venues';
import { SignInPrompt } from '@/components/SignInPrompt';
import { Button, Card, ErrorState, Input, Screen, Segmented, Skeleton, Text } from '@/components/ui';
import { tap } from '@/lib/haptics';
import { radius } from '@/theme';
import { newIdempotencyKey } from '@/lib/idempotency';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

export default function BookScreen() {
  const { branchId } = useLocalSearchParams<{ branchId: string }>();
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const idempotencyKey = useRef(newIdempotencyKey()).current;

  const venue = useQuery({ queryKey: ['venue', branchId], queryFn: () => getVenueDetails(branchId!), enabled: Boolean(branchId) });
  const policy = venue.data?.policy;
  const branch = venue.data?.branch;

  const [date, setDate] = useState<string | null>(null);
  const [party, setParty] = useState(2);
  const [time, setTime] = useState<string | null>(null);
  const [seating, setSeating] = useState<SeatingPreference>('no_preference');
  const [requests, setRequests] = useState('');
  // null = not edited yet, so the profile value (which may load later) is used.
  const [nameInput, setName] = useState<string | null>(null);
  const [phoneInput, setPhone] = useState<string | null>(null);
  const name = nameInput ?? profile?.full_name ?? '';
  const phone = phoneInput ?? profile?.phone ?? '';
  const [ack, setAck] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const dates = useMemo(() => {
    if (!branch || !policy) return [];
    const today = todayInTimezone(branch.timezone);
    const closed = new Set(venue.data?.closedDates.map((c) => c.exception_date));
    return Array.from({ length: Math.min(policy.max_advance_days, 30) + 1 }, (_, i) => addDays(today, i)).filter((d) => !closed.has(d));
  }, [branch, policy, venue.data?.closedDates]);
  const selectedDate = date ?? dates[0] ?? null;

  const slots = useQuery({
    queryKey: ['slots', branchId, selectedDate, party],
    queryFn: () => getAvailableSlots(branchId!, selectedDate!, party),
    enabled: Boolean(branchId && selectedDate),
  });

  const submit = useMutation({
    mutationFn: async () => {
      const parsed = reservationRequestSchema.safeParse({
        branchId, date: selectedDate, time, partySize: party, seatingPreference: seating,
        specialRequests: requests || undefined, contactName: name, contactPhone: phone,
        policyAcknowledged: ack, idempotencyKey,
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message === 'policy_not_acknowledged' ? 'policy_not_acknowledged' : 'invalid_input');
      return createReservation(parsed.data);
    },
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ['reservations'] });
      router.replace({ pathname: '/reservation/[id]', params: { id: r.id, submitted: '1' } });
    },
    onError: (e) => {
      setFormError(errorMessage(e, locale));
      void slots.refetch();
    },
  });

  if (!user) return <Screen><SignInPrompt /></Screen>;
  if (venue.isError) return <Screen><ErrorState error={venue.error} onRetry={() => void venue.refetch()} /></Screen>;
  if (!branch || !policy) return <Screen edges={[]}><Skeleton height={72} radius={radius.lg} /><Skeleton height={110} radius={radius.lg} /><Skeleton height={160} radius={radius.lg} /></Screen>;

  const available = (slots.data ?? []).filter((s) => s.is_available);
  const canSubmit = Boolean(selectedDate && time && ack && name.trim().length >= 2 && phone.trim().length >= 6);
  const offersBoth = branch.has_indoor_seating && branch.has_outdoor_seating;
  const cancellationText = localized(policy as unknown as Record<string, unknown>, 'cancellation_policy', locale);
  const reservationText = localized(policy as unknown as Record<string, unknown>, 'reservation_policy', locale);

  return (
    <Screen edges={[]} footer={
      <View style={{ gap: 8 }}>
        {formError ? <Text accessibilityRole="alert" style={{ color: colors.danger, textAlign: 'center' }}>{formError}</Text> : null}
        <View style={styles.footerRow}>
          <View style={{ flex: 1 }}>
            <Text variant="caption" muted numberOfLines={1}>
              {[selectedDate ? formatDate(selectedDate, locale) : null, time ? formatTime(time, locale) : null].filter(Boolean).join(' · ') || t('booking.time')}
            </Text>
            <Text style={{ fontWeight: '700' }}>{t('common.guests', { count: party })}</Text>
          </View>
          <Button title={t('booking.submit')} variant="accent" icon="paper-plane" disabled={!canSubmit} loading={submit.isPending}
            onPress={() => { setFormError(null); submit.mutate(); }} />
        </View>
      </View>
    }>
      <View style={[styles.venue, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {branch.cover_image_url ? <Image source={{ uri: branch.cover_image_url }} style={styles.venueImg} contentFit="cover" /> : null}
        <View style={{ flex: 1 }}>
          <Text variant="heading" numberOfLines={1}>{localizedText(branch, 'name', locale)}</Text>
          <Text variant="caption" muted>{t('booking.partyHint', { min: policy.min_party_size, max: policy.max_party_size })}</Text>
        </View>
      </View>

      <Text variant="title">{t('booking.whenTitle')}</Text>

      <Section title={t('booking.date')} icon="calendar-outline">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {dates.map((d) => {
            const sel = selectedDate === d;
            const p = dateParts(d, locale);
            return (
              <Pressable key={d} accessibilityRole="button" accessibilityLabel={formatDate(d, locale)} accessibilityState={{ selected: sel }}
                onPress={() => { tap(); setDate(d); setTime(null); }}
                style={[styles.day, { backgroundColor: sel ? colors.primary : colors.card, borderColor: sel ? colors.primary : colors.border }]}>
                <Text variant="caption" style={{ color: sel ? colors.onPrimary : colors.textMuted, fontSize: 12 }}>{p.weekday}</Text>
                <Text variant="title" style={{ color: sel ? colors.onPrimary : colors.text, fontSize: 22, lineHeight: 28 }}>{p.day}</Text>
                <Text variant="caption" style={{ color: sel ? colors.onPrimary : colors.textMuted, fontSize: 11 }}>{p.month}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Section>

      <Section title={t('booking.guests')} icon="people-outline">
        <View style={[styles.stepper, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Stepper icon="remove" label="-" disabled={party <= policy.min_party_size} onPress={() => { setParty(party - 1); setTime(null); }} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text variant="display" accessibilityLiveRegion="polite" style={{ fontSize: 30, lineHeight: 36 }}>{party}</Text>
            <Text variant="caption" muted>{t('booking.guests')}</Text>
          </View>
          <Stepper icon="add" label="+" disabled={party >= policy.max_party_size} onPress={() => { setParty(party + 1); setTime(null); }} />
        </View>
      </Section>

      <Section title={t('booking.time')} icon="time-outline">
        {slots.isLoading ? <Skeleton height={48} radius={radius.md} /> : slots.isError ? (
          <ErrorState error={slots.error} onRetry={() => void slots.refetch()} />
        ) : available.length === 0 ? (
          <View style={[styles.notice, { backgroundColor: colors.fill }]}>
            <Ionicons name="moon-outline" size={18} color={colors.textMuted} />
            <Text muted style={{ flex: 1 }}>{t('booking.noSlots')}</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {available.map((s) => {
              const sel = time === s.slot_time;
              return (
                <Pressable key={s.slot_time} accessibilityRole="button" accessibilityState={{ selected: sel }}
                  onPress={() => { tap(); setTime(s.slot_time); }}
                  style={[styles.slot, { backgroundColor: sel ? colors.accent : colors.card, borderColor: sel ? colors.accent : colors.border }]}>
                  <Text style={{ fontWeight: '700', color: sel ? colors.onAccent : colors.text }}>{formatTime(s.slot_time, locale)}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </Section>

      {offersBoth ? (
        <Section title={t('booking.seating')} icon="leaf-outline">
          <Segmented
            value={seating}
            onChange={setSeating}
            options={[
              { key: 'no_preference', label: t('booking.seatingAny') },
              { key: 'indoor', label: t('booking.seatingIndoor') },
              { key: 'outdoor', label: t('booking.seatingOutdoor') },
            ]}
          />
        </Section>
      ) : null}

      <Text variant="title" style={{ marginTop: 8 }}>{t('booking.detailsTitle')}</Text>
      <Input label={t('auth.fullName')} icon="person-outline" value={name} onChangeText={setName} autoComplete="name" />
      <Input label={t('auth.phone')} icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
      <Input label={t('booking.specialRequests')} placeholder={t('booking.specialRequestsPlaceholder')} value={requests}
        onChangeText={setRequests} multiline maxLength={1000} style={{ minHeight: 90, paddingTop: 14, textAlignVertical: 'top' }} />

      <Card>
        <Text variant="heading">{t('booking.summary')}</Text>
        <SummaryRow icon="storefront-outline" text={localizedText(branch, 'name', locale)} />
        <SummaryRow icon="calendar-outline" text={selectedDate ? formatDate(selectedDate, locale) : '–'} />
        <SummaryRow icon="time-outline" text={time ? formatTime(time, locale) : '–'} />
        <SummaryRow icon="people-outline" text={t('common.guests', { count: party })} />
        {reservationText ? <Text variant="caption" muted style={{ marginTop: 6 }}>{reservationText}</Text> : null}
        {cancellationText ? <Text variant="caption" muted>{cancellationText}</Text> : null}
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ack }} onPress={() => { tap(); setAck(!ack); }} style={styles.ack}>
          <View style={[styles.check, { borderColor: ack ? colors.accent : colors.border, backgroundColor: ack ? colors.accent : 'transparent' }]}>
            {ack ? <Ionicons name="checkmark" size={16} color={colors.onAccent} /> : null}
          </View>
          <Text style={{ flex: 1 }}>{t('booking.acknowledge')}</Text>
        </Pressable>
        <View style={[styles.notice, { backgroundColor: colors.warningBg }]}>
          <Ionicons name="hourglass-outline" size={16} color={colors.warning} />
          <Text variant="caption" style={{ color: colors.warning, flex: 1, fontWeight: '600' }}>{t('booking.notConfirmedYet')}</Text>
        </View>
      </Card>
    </Screen>
  );
}

function dateParts(iso: string, locale: 'en' | 'ar') {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  const loc = intlLocale(locale);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { ...o, timeZone: 'UTC' }).format(date);
  return { weekday: f({ weekday: 'short' }), day: f({ day: 'numeric' }), month: f({ month: 'short' }) };
}

function Section({ title, icon, children }: { title: string; icon: React.ComponentProps<typeof Ionicons>['name']; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.sectionTitle}>
        <Ionicons name={icon} size={17} color={colors.textMuted} />
        <Text variant="subheading" style={{ fontWeight: '700' }}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function SummaryRow({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionTitle}>
      <Ionicons name={icon} size={17} color={colors.textMuted} />
      <Text style={{ flex: 1, fontWeight: '500' }}>{text}</Text>
    </View>
  );
}

function Stepper({ icon, label, disabled, onPress }: { icon: 'add' | 'remove'; label: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [styles.stepBtn, { backgroundColor: colors.fill, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 }]}>
      <Ionicons name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  venue: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  venueImg: { width: 56, height: 56, borderRadius: radius.sm },
  row: { flexDirection: 'row', gap: 10 },
  day: { width: 70, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  stepBtn: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slot: { flexBasis: '30%', flexGrow: 1, maxWidth: '33%', height: 48, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ack: { flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 8 },
  check: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
