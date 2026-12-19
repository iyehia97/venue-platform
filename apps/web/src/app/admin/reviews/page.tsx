import type { Review } from '@venue/shared';
import { requireAdmin } from '@/lib/auth';
import { moderateReview } from '../actions';

export default async function ReviewsAdmin() {
  const { supabase } = await requireAdmin();
  const [{ data: reports }, { data: reviews }] = await Promise.all([
    supabase.from('review_reports').select('id, reason, status, created_at, reviews(id, rating, comment, author_name, status, branches(name))').eq('status', 'open').order('created_at'),
    supabase.from('reviews').select('*, branches(name)').order('created_at', { ascending: false }).limit(100),
  ]);
  type Rv = Review & { branches: { name: string } | null };
  const Mod = ({ id, status }: { id: string; status: string }) => (
    <form action={moderateReview} className="row">
      <input type="hidden" name="id" value={id} />
      {status !== 'published' ? <button className="btn secondary" name="status" value="published">Publish</button> : null}
      {status !== 'hidden' ? <button className="btn secondary" name="status" value="hidden">Hide</button> : null}
      {status !== 'removed' ? <button className="btn danger" name="status" value="removed">Remove</button> : null}
    </form>
  );
  return (
    <div className="stack">
      <h1>Reviews</h1>
      <section className="stack">
        <h2>Open reports</h2>
        {(reports ?? []).length === 0 ? <div className="card empty">No open reports.</div> : (
          <table><thead><tr><th>Venue</th><th>Review</th><th>Report reason</th><th></th></tr></thead><tbody>
            {((reports ?? []) as unknown as { id: string; reason: string; reviews: Rv | null }[]).map((r) => (
              <tr key={r.id}><td>{r.reviews?.branches?.name}</td><td>{'★'.repeat(r.reviews?.rating ?? 0)} {r.reviews?.comment}</td><td>{r.reason}</td>
                <td>{r.reviews ? <Mod id={r.reviews.id} status={r.reviews.status} /> : null}</td></tr>
            ))}
          </tbody></table>
        )}
      </section>
      <section className="stack">
        <h2>Latest reviews</h2>
        <table><thead><tr><th>Venue</th><th>Rating</th><th>Comment</th><th>Status</th><th></th></tr></thead><tbody>
          {((reviews ?? []) as Rv[]).map((r) => (
            <tr key={r.id}><td>{r.branches?.name}</td><td>{'★'.repeat(r.rating)}</td>
              <td>{r.comment} {r.is_sample ? <span className="badge neutral">sample</span> : null}</td><td>{r.status}</td><td><Mod id={r.id} status={r.status} /></td></tr>
          ))}
        </tbody></table>
      </section>
    </div>
  );
}
