import type { Profile } from '@venue/shared';
import { requireAdmin } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { setUserStatus } from '../actions';

export default async function CustomersAdmin({ searchParams }: { searchParams: Promise<{ q?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase, user } = await requireAdmin();
  let q = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(200);
  if (sp.q) q = q.or(`full_name.ilike.%${sp.q.replace(/[%,()]/g, '')}%,phone.ilike.%${sp.q.replace(/[%,()]/g, '')}%`);
  const { data } = await q;
  return (
    <div className="stack">
      <h1>Users</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <form className="row" method="get"><input name="q" defaultValue={sp.q} placeholder="Name or phone" aria-label="Search" /><button className="btn secondary">Search</button></form>
      <table>
        <thead><tr><th>Name</th><th>Phone</th><th>Language</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {((data ?? []) as (Profile & { created_at: string })[]).map((p) => (
            <tr key={p.id}>
              <td>{p.full_name ?? '—'}</td><td>{p.phone ?? '—'}</td><td>{p.locale}</td>
              <td><span className={`badge ${p.status === 'active' ? 'success' : 'danger'}`}>{p.status}</span></td>
              <td>{p.id !== user.id ? (
                <form action={setUserStatus} className="row">
                  <input type="hidden" name="id" value={p.id} />
                  {p.status === 'active'
                    ? <><input name="reason" placeholder="Reason" aria-label="Reason" required /><button className="btn danger" name="status" value="suspended">Suspend</button></>
                    : <button className="btn secondary" name="status" value="active">Activate</button>}
                </form>
              ) : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
