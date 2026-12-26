import { translate, type Review } from '@venue/shared';
import { requireAdmin } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';
import { moderateReview } from '../actions';

export default async function ReviewsAdmin() {
  const { supabase } = await requireAdmin();
  const { t, locale } = await getI18n();
  const [{ data: reports }, { data: reviews }] = await Promise.all([
    supabase.from('review_reports').select('id, reason, status, created_at, reviews(id, rating, comment, author_name, status, branches(name))').eq('status', 'open').order('created_at'),
    supabase.from('reviews').select('*, branches(name)').order('created_at', { ascending: false }).limit(100),
  ]);
  type Rv = Review & { branches: { name: string } | null };
  // The app stores "code" or "code: details"; show the code as a label and keep the customer's own words.
  const reportReason = (raw: string) => {
    const [code = '', ...rest] = raw.split(': ');
    const key = `review.reason_${code}`;
    const label = translate(locale, key);
    return label === key ? raw : [label, ...rest].join(': ');
  };
  const Mod = ({ id, status }: { id: string; status: string }) => (
    <form action={moderateReview} className="row">
      <input type="hidden" name="id" value={id} />
      {status !== 'published' ? <button className="btn secondary" name="status" value="published">{t('admin.publish')}</button> : null}
      {status !== 'hidden' ? <button className="btn secondary" name="status" value="hidden">{t('admin.hide')}</button> : null}
      {status !== 'removed' ? <button className="btn danger" name="status" value="removed">{t('common.remove')}</button> : null}
    </form>
  );
  return (
    <div className="stack">
      <h1>{t('admin.reviews')}</h1>
      <section className="stack">
        <h2>{t('admin.openReports')}</h2>
        {(reports ?? []).length === 0 ? <div className="card empty">{t('admin.noOpenReports')}</div> : (
          <table><thead><tr><th>{t('common.venue')}</th><th>{t('admin.review')}</th><th>{t('admin.reportReason')}</th><th></th></tr></thead><tbody>
            {((reports ?? []) as unknown as { id: string; reason: string; reviews: Rv | null }[]).map((r) => (
              <tr key={r.id}><td>{r.reviews?.branches?.name}</td><td>{'★'.repeat(r.reviews?.rating ?? 0)} <bdi>{r.reviews?.comment}</bdi></td><td><bdi>{reportReason(r.reason)}</bdi></td>
                <td>{r.reviews ? <Mod id={r.reviews.id} status={r.reviews.status} /> : null}</td></tr>
            ))}
          </tbody></table>
        )}
      </section>
      <section className="stack">
        <h2>{t('admin.latestReviews')}</h2>
        <table><thead><tr><th>{t('common.venue')}</th><th>{t('common.rating')}</th><th>{t('common.comment')}</th><th>{t('common.status')}</th><th></th></tr></thead><tbody>
          {((reviews ?? []) as Rv[]).map((r) => (
            <tr key={r.id}><td>{r.branches?.name}</td><td>{'★'.repeat(r.rating)}</td>
              <td><bdi>{r.comment}</bdi> {r.is_sample ? <span className="badge neutral">{t('admin.sample')}</span> : null}</td><td>{t(`reviewStatus.${r.status}`)}</td><td><Mod id={r.id} status={r.status} /></td></tr>
          ))}
        </tbody></table>
      </section>
    </div>
  );
}
