import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addDays, customerActions, errorMessage, formatDate, formatTime, intlLocale, localized, localizedText, spacing, todayInTimezone,
} from '@venue/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { cancelModification, cancelReservation, getReservation, requestModification, submitReview } from '@/api/reservations';
import { getAvailableSlots } from '@/api/venues';
import { EntryPass } from '@/components/reservation/EntryPass';
import { Button, Card, Chip, ErrorState, Input, Screen, Skeleton, StatusBadge, Text } from '@/components/ui';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { imageScrim, radius } from '@/theme';

export default function ReservationDetails() {
  const { id, submitted } = useLocalSearchParams<{ id: string; submitted?: string }>();
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['reservation', id], queryFn: () => getReservation(id!), enabled: Boolean(id) });
  const [panel, setPanel] = useState<'none' | 'cancel' | 'modify' | 'review'>('none');
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['reservation', id] });
    void qc.invalidateQueries({ queryKey: ['reservations'] });
  };
  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { setPanel('none'); setError(null); refresh(); },
    onError: (e) => setError(errorMessage(e, locale)),
  });

  if (q.isError) return <Screen edges={[]}><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Screen>;
  if (!q.data) return <Screen edges={[]}><Skeleton height={300} radius={radius.lg} /><Skeleton height={56} radius={radius.md} /></Screen>;

  const { reservation: r, history, modifications, policy, hasReview } = q.data;
  const pendingMod = modifications.find((m) => m.status === 'pending');
  const actions = policy
    ? customerActions(
        { status: r.status, startsAt: new Date(r.starts_at), hasReview, hasPendingModification: Boolean(pendingMod) },
        {
          cancellationCutoffMinutes: policy.cancellation_cutoff_minutes,
          modificationCutoffMinutes: policy.modification_cutoff_minutes,
          allowCustomerModification: policy.allow_customer_modification,
          noShowGraceMinutes: policy.no_show_grace_minutes,
        },
      )
    : [];
  const cancellationText = policy ? localized(policy as unknown as Record<string, unknown>, 'cancellation_policy', locale) : '';

  return (
    <Screen edges={[]} refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {submitted && r.status === 'pending' ? (
        <View style={[styles.banner, { backgroundColor: colors.successBg }]}>
          <View style={[styles.bannerIcon, { backgroundColor: colors.success }]}>
            <Ionicons name="paper-plane" size={18} color={colors.successBg} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="subheading" style={{ fontWeight: '700', color: colors.success }}>{t('booking.submittedTitle')}</Text>
            <Text variant="caption" style={{ color: colors.text }}>{t('booking.submittedBody')}</Text>
          </View>
        </View>
      ) : null}

      <View style={[styles.ticket, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Pressable accessibilityRole="link" onPress={() => router.push(`/venue/${r.branch_id}`)} style={styles.ticketHead}>
          {r.branches?.cover_image_url ? (
            <Image source={{ uri: r.branches.cover_image_url }} style={StyleSheet.absoluteFill} contentFit="cover" />
          ) : <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.skeleton }]} />}
          <LinearGradient colors={imageScrim} locations={[0.2, 0.5, 1]} style={StyleSheet.absoluteFill} />
          <View style={{ padding: 16, gap: 8 }}>
            <StatusBadge status={r.status} />
            <Text variant="title" style={{ color: colors.onImage }} numberOfLines={2}>{r.branches ? localizedText(r.branches, 'name', locale) : ''}</Text>
          </View>
        </Pressable>
        <View style={styles.ticketGrid}>
          <Info icon="calendar-outline" label={t('booking.date')} value={formatDate(r.reservation_date, locale)} />
          <Info icon="time-outline" label={t('booking.time')} value={formatTime(r.reservation_time, locale)} />
          <Info icon="people-outline" label={t('booking.guests')} value={String(r.party_size)} />
        </View>
        <View style={[styles.perforation, { borderColor: colors.border }]} />
        <View style={styles.refRow}>
          <View style={{ flex: 1 }}>
            <Text variant="label" muted>{t('booking.reference')}</Text>
            <Text variant="heading" selectable style={{ letterSpacing: 1.5 }}>{r.reference}</Text>
          </View>
          {r.status === 'pending' ? (
            <View style={[styles.pill, { backgroundColor: colors.warningBg }]}>
              <Ionicons name="hourglass-outline" size={14} color={colors.warning} />
              <Text variant="caption" style={{ color: colors.warning, fontWeight: '700' }}>{t('booking.notConfirmedYet')}</Text>
            </View>
          ) : null}
        </View>
        <EntryPass reservation={r} />
        {r.status_reason || r.special_requests ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 4 }}>
            {r.status_reason ? <Text variant="caption" muted>{r.status_reason}</Text> : null}
            {r.special_requests ? <Text variant="caption" muted>“{r.special_requests}”</Text> : null}
          </View>
        ) : null}
      </View>

      {pendingMod ? (
        <Card>
          <Text variant="heading">{t('reservations.modifyPending')}</Text>
          <Text muted>
            {[pendingMod.new_date ? formatDate(pendingMod.new_date, locale) : null, pendingMod.new_time ? formatTime(pendingMod.new_time, locale) : null,
              pendingMod.new_party_size ? t('common.guests', { count: pendingMod.new_party_size }) : null].filter(Boolean).join(' · ')}
          </Text>
          <Button title={t('common.cancel')} variant="secondary" loading={run.isPending} onPress={() => run.mutate(() => cancelModification(pendingMod.id))} />
        </Card>
      ) : null}

      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}

      <View style={{ gap: spacing.sm }}>
        {actions.includes('modify') ? <Button title={t('reservations.modify')} variant="secondary" onPress={() => setPanel(panel === 'modify' ? 'none' : 'modify')} /> : null}
        {actions.includes('review') ? <Button title={t('reservations.review')} variant="accent" onPress={() => setPanel('review')} /> : null}
        {actions.includes('cancel') ? <Button title={t('reservations.cancel')} variant="danger" onPress={() => setPanel(panel === 'cancel' ? 'none' : 'cancel')} /> : null}
        {actions.includes('contact_venue') ? (
          <Card>
            <Text>{t('reservations.contactVenue')}</Text>
            {r.branches?.phone ? <Button title={t('venue.call')} variant="secondary" onPress={() => void Linking.openURL(`tel:${r.branches!.phone}`)} /> : null}
          </Card>
        ) : null}
      </View>

      {panel === 'cancel' ? <CancelPanel loading={run.isPending} policyText={cancellationText}
        onConfirm={(reason) => run.mutate(() => cancelReservation(r.id, reason))} /> : null}
      {panel === 'modify' ? <ModifyPanel loading={run.isPending} branchId={r.branch_id} timezone={r.branches?.timezone ?? 'Africa/Cairo'}
        maxDays={policy?.max_advance_days ?? 30} minParty={policy?.min_party_size ?? 1} maxParty={policy?.max_party_size ?? 10}
        currentParty={r.party_size} onSubmit={(change) => run.mutate(() => requestModification(r.id, change))} /> : null}
      {panel === 'review' ? <ReviewPanel loading={run.isPending} onSubmit={(rating, comment) => run.mutate(() => submitReview(r.id, rating, comment))} /> : null}

      {history.length ? (
        <Card>
          <Text variant="heading">{t('reservations.history')}</Text>
          {history.map((h) => (
            <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent }} />
              <Text style={{ flex: 1, fontWeight: '600' }}>{t(`status.${h.to_status}`)}</Text>
              <Text variant="caption" muted>{new Date(h.created_at).toLocaleString(intlLocale(locale))}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function CancelPanel({ onConfirm, loading, policyText }: { onConfirm: (reason: string) => void; loading: boolean; policyText: string }) {
  const { t } = useI18n();
  const [reason, setReason] = useState('');
  return (
    <Card>
      <Text variant="heading">{t('reservations.cancelConfirm')}</Text>
      {policyText ? <Text variant="caption" muted>{policyText}</Text> : null}
      <Input label={t('reservations.cancelReason')} value={reason} onChangeText={setReason} maxLength={300} />
      <Button title={t('common.confirm')} variant="danger" loading={loading}
        onPress={() => Alert.alert(t('reservations.cancelConfirm'), '', [
          { text: t('common.back'), style: 'cancel' },
          { text: t('common.confirm'), style: 'destructive', onPress: () => onConfirm(reason) },
        ])} />
    </Card>
  );
}

function ModifyPanel(props: {
  branchId: string; timezone: string; maxDays: number; minParty: number; maxParty: number; currentParty: number; loading: boolean;
  onSubmit: (c: { date?: string; time?: string; partySize?: number }) => void;
}) {
  const { t, locale } = useI18n();
  const [party, setParty] = useState(props.currentParty);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const today = todayInTimezone(props.timezone);
  const dates = Array.from({ length: Math.min(props.maxDays, 30) + 1 }, (_, i) => addDays(today, i));
  const slots = useQuery({
    queryKey: ['slots', props.branchId, date, party],
    queryFn: () => getAvailableSlots(props.branchId, date!, party),
    enabled: Boolean(date),
  });
  const changed = party !== props.currentParty || (date && time);
  return (
    <Card>
      <Text variant="heading">{t('reservations.modify')}</Text>
      <Text variant="caption" muted>{t('booking.guests')}</Text>
      <ScrollView horizontal contentContainerStyle={{ gap: spacing.sm }}>
        {Array.from({ length: props.maxParty - props.minParty + 1 }, (_, i) => props.minParty + i).map((n) => (
          <Chip key={n} label={String(n)} selected={party === n} onPress={() => setParty(n)} />
        ))}
      </ScrollView>
      <Text variant="caption" muted>{t('booking.date')}</Text>
      <ScrollView horizontal contentContainerStyle={{ gap: spacing.sm }}>
        {dates.map((d) => <Chip key={d} label={formatDate(d, locale)} selected={date === d} onPress={() => { setDate(date === d ? null : d); setTime(null); }} />)}
      </ScrollView>
      {date ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {(slots.data ?? []).filter((s) => s.is_available).map((s) => (
            <Chip key={s.slot_time} label={formatTime(s.slot_time, locale)} selected={time === s.slot_time} onPress={() => setTime(s.slot_time)} />
          ))}
          {slots.data && !slots.data.some((s) => s.is_available) ? <Text muted>{t('booking.noSlots')}</Text> : null}
        </View>
      ) : null}
      <Button title={t('booking.submit')} disabled={!changed} loading={props.loading}
        onPress={() => props.onSubmit({
          partySize: party !== props.currentParty ? party : undefined,
          date: date && time ? date : undefined,
          time: date && time ? time : undefined,
        })} />
    </Card>
  );
}

function ReviewPanel({ onSubmit, loading }: { onSubmit: (rating: number, comment: string) => void; loading: boolean }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  return (
    <Card>
      <Text variant="heading">{t('reservations.review')}</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setRating(n)} accessibilityRole="button" accessibilityLabel={`${n}`} hitSlop={6}>
            <Ionicons name={n <= rating ? 'star' : 'star-outline'} size={32} color={colors.accent} />
          </Pressable>
        ))}
      </View>
      <Input value={comment} onChangeText={setComment} multiline maxLength={2000} style={{ minHeight: 80, paddingTop: spacing.md }} />
      <Button title={t('common.save')} disabled={rating === 0} loading={loading} onPress={() => onSubmit(rating, comment)} />
    </Card>
  );
}

function Info({ icon, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Ionicons name={icon} size={13} color={colors.textMuted} />
        <Text variant="caption" muted style={{ fontSize: 12 }}>{label}</Text>
      </View>
      <Text style={{ fontWeight: '700' }} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.lg, alignItems: 'center' },
  bannerIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  ticket: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  ticketHead: { height: 170, justifyContent: 'flex-end' },
  ticketGrid: { flexDirection: 'row', padding: 16, gap: 12 },
  perforation: { borderTopWidth: 1.5, borderStyle: 'dashed', marginHorizontal: 16 },
  refRow: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
});
