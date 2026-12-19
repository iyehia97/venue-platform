import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addDays, errorMessage, formatDate, formatTime, localized, radii, reservationRequestSchema, spacing,
  todayInTimezone, type SeatingPreference,
} from '@venue/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { createReservation } from '@/api/reservations';
import { getAvailableSlots, getVenueDetails } from '@/api/venues';
import { SignInPrompt } from '@/components/SignInPrompt';
import { Button, Card, Chip, ErrorState, Input, Screen, Skeleton, Text } from '@/components/ui';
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
  if (!branch || !policy) return <Screen><Skeleton height={40} /><Skeleton height={120} /><Skeleton height={120} /></Screen>;

  const available = (slots.data ?? []).filter((s) => s.is_available);
  const canSubmit = Boolean(selectedDate && time && ack && name.trim().length >= 2 && phone.trim().length >= 6);
  const offersBoth = branch.has_indoor_seating && branch.has_outdoor_seating;
  const cancellationText = localized(policy as unknown as Record<string, unknown>, 'cancellation_policy', locale);
  const reservationText = localized(policy as unknown as Record<string, unknown>, 'reservation_policy', locale);

  return (
    <Screen edges={[]} footer={
      <View style={{ gap: spacing.sm }}>
        {formError ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{formError}</Text> : null}
        <Button title={t('booking.submit')} variant="accent" full disabled={!canSubmit} loading={submit.isPending}
          onPress={() => { setFormError(null); submit.mutate(); }} />
      </View>
    }>
      <Text variant="title">{branch.name}</Text>

      <Text variant="heading">{t('booking.date')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {dates.map((d) => (
          <Chip key={d} label={formatDate(d, locale)} selected={selectedDate === d} onPress={() => { setDate(d); setTime(null); }} />
        ))}
      </ScrollView>

      <Text variant="heading">{t('booking.guests')}</Text>
      <View style={styles.stepper}>
        <Stepper icon="remove" label="-" disabled={party <= policy.min_party_size} onPress={() => { setParty(party - 1); setTime(null); }} />
        <Text variant="title" accessibilityLiveRegion="polite">{party}</Text>
        <Stepper icon="add" label="+" disabled={party >= policy.max_party_size} onPress={() => { setParty(party + 1); setTime(null); }} />
        <Text muted>{t('venue.partySize', { min: policy.min_party_size, max: policy.max_party_size })}</Text>
      </View>

      <Text variant="heading">{t('booking.time')}</Text>
      {slots.isLoading ? <Skeleton height={44} /> : slots.isError ? (
        <ErrorState error={slots.error} onRetry={() => void slots.refetch()} />
      ) : available.length === 0 ? (
        <Text muted>{t('booking.noSlots')}</Text>
      ) : (
        <View style={styles.wrap}>
          {available.map((s) => (
            <Chip key={s.slot_time} label={formatTime(s.slot_time, locale)} selected={time === s.slot_time} onPress={() => setTime(s.slot_time)} />
          ))}
        </View>
      )}

      {offersBoth ? (
        <>
          <Text variant="heading">{t('booking.seating')}</Text>
          <View style={styles.wrap}>
            <Chip label={t('booking.seatingAny')} selected={seating === 'no_preference'} onPress={() => setSeating('no_preference')} />
            <Chip label={t('booking.seatingIndoor')} selected={seating === 'indoor'} onPress={() => setSeating('indoor')} />
            <Chip label={t('booking.seatingOutdoor')} selected={seating === 'outdoor'} onPress={() => setSeating('outdoor')} />
          </View>
        </>
      ) : null}

      <Input label={t('booking.specialRequests')} placeholder={t('booking.specialRequestsPlaceholder')} value={requests}
        onChangeText={setRequests} multiline maxLength={1000} style={{ minHeight: 80, paddingTop: spacing.md }} />

      <Text variant="heading">{t('booking.contactInfo')}</Text>
      <Input label={t('auth.fullName')} value={name} onChangeText={setName} autoComplete="name" />
      <Input label={t('auth.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />

      <Card>
        <Text variant="heading">{t('booking.summary')}</Text>
        <Text>{branch.name}</Text>
        <Text muted>
          {[selectedDate ? formatDate(selectedDate, locale) : null, time ? formatTime(time, locale) : null, t('common.guests', { count: party })].filter(Boolean).join(' · ')}
        </Text>
        {reservationText ? <Text variant="caption" muted>{reservationText}</Text> : null}
        {cancellationText ? <Text variant="caption" muted>{cancellationText}</Text> : null}
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ack }} onPress={() => setAck(!ack)} style={styles.ack}>
          <Ionicons name={ack ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
          <Text style={{ flex: 1 }}>{t('booking.acknowledge')}</Text>
        </Pressable>
        <Text variant="caption" style={{ color: colors.warning }}>{t('booking.notConfirmedYet')}</Text>
      </Card>
    </Screen>
  );
}

function Stepper({ icon, label, disabled, onPress }: { icon: 'add' | 'remove'; label: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={[styles.stepBtn, { borderColor: colors.border, opacity: disabled ? 0.4 : 1 }]}>
      <Ionicons name={icon} size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  stepBtn: { width: 44, height: 44, borderRadius: radii.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  ack: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', marginTop: spacing.sm },
});
