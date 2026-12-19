import type { Branch } from '@venue/shared';
import { requireAdmin } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { setBranchStatus, setFeatured } from '../actions';

export default async function VenuesAdmin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from('branches').select('*, merchants(display_name), venue_categories(name_en)').order('name');
  type Row = Branch & { merchants: { display_name: string } | null; venue_categories: { name_en: string } | null };
  return (
    <div className="stack">
      <h1>Venues</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <table>
        <thead><tr><th>Venue</th><th>Merchant</th><th>Category</th><th>Status</th><th>Rating</th><th>Featured</th><th>Moderation</th></tr></thead>
        <tbody>
          {((data ?? []) as Row[]).map((b) => (
            <tr key={b.id}>
              <td><strong>{b.name}</strong></td><td>{b.merchants?.display_name}</td><td>{b.venue_categories?.name_en}</td>
              <td><span className={`badge ${b.status === 'published' ? 'success' : b.status === 'draft' ? 'neutral' : 'danger'}`}>{b.status}</span></td>
              <td>{Number(b.rating_avg).toFixed(1)} ({b.rating_count})</td>
              <td>
                <form action={setFeatured} className="row">
                  <input type="hidden" name="id" value={b.id} />
                  <input type="hidden" name="featured" value={String(!b.is_featured)} />
                  {!b.is_featured ? <input type="date" name="until" aria-label="Featured until" /> : null}
                  <button className={`btn ${b.is_featured ? 'secondary' : 'gold'}`}>{b.is_featured ? 'Unfeature' : 'Feature'}</button>
                </form>
              </td>
              <td>
                <form action={setBranchStatus} className="row">
                  <input type="hidden" name="id" value={b.id} />
                  {b.status === 'suspended'
                    ? <button className="btn secondary" name="status" value="published">Reinstate</button>
                    : <><input name="reason" placeholder="Reason" aria-label="Reason" required /><button className="btn danger" name="status" value="suspended">Suspend</button></>}
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
