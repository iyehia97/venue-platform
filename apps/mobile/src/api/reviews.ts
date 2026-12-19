import { supabase } from '@/lib/supabase';

export const REPORT_REASONS = ['spam', 'offensive', 'not_relevant', 'fake', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Report a review for moderation. RLS only lets the signed-in user report as themselves. */
export async function reportReview(reporterId: string, reviewId: string, reason: ReportReason, details: string): Promise<'reported' | 'already_reported'> {
  const text = [reason, details.trim()].filter(Boolean).join(': ').slice(0, 500);
  const { error } = await supabase.from('review_reports').insert({ review_id: reviewId, reporter_id: reporterId, reason: text });
  if (error?.code === '23505') return 'already_reported';
  if (error) throw error;
  return 'reported';
}
