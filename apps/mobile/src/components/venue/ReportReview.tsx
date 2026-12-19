import { errorMessage, spacing } from '@venue/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { REPORT_REASONS, reportReview, type ReportReason } from '@/api/reviews';
import { Button, Chip, Input, Text } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

/** "Report" link under a review, expanding into a reason picker. Reports go to the admin moderation queue. */
export function ReportReview({ reviewId }: { reviewId: string }) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (done) return <Text variant="caption" muted accessibilityLiveRegion="polite">{done}</Text>;

  if (!open) {
    return (
      <Pressable
        accessibilityRole="button"
        hitSlop={8}
        onPress={() => (user ? setOpen(true) : router.push('/auth/sign-in'))}
        style={{ alignSelf: 'flex-start' }}
      >
        <Text variant="caption" style={{ color: colors.textMuted, textDecorationLine: 'underline' }}>{t('review.report')}</Text>
      </Pressable>
    );
  }

  const submit = async () => {
    if (!user || !reason) return;
    if (reason === 'other' && details.trim().length < 3) {
      setError(t('review.reportDetailsRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await reportReview(user.id, reviewId, reason, details);
      setDone(t(result === 'reported' ? 'review.reportSent' : 'review.reportAlready'));
    } catch (e) {
      setError(errorMessage(e, locale));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="caption" style={{ fontWeight: '600' }}>{t('review.reportTitle')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {REPORT_REASONS.map((r) => (
          <Chip key={r} label={t(`review.reason_${r}`)} selected={reason === r} onPress={() => setReason(r)} />
        ))}
      </View>
      <Input
        placeholder={t('review.reportDetails')}
        value={details}
        onChangeText={setDetails}
        maxLength={400}
        multiline
        error={error ?? undefined}
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button title={t('review.reportSubmit')} variant="danger" onPress={() => void submit()} disabled={!reason} loading={busy} />
        <Button title={t('common.cancel')} variant="ghost" onPress={() => setOpen(false)} disabled={busy} />
      </View>
    </View>
  );
}
