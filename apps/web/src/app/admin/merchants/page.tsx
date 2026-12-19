import type { Merchant } from '@venue/shared';
import { requireAdmin } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { setMerchantStatus } from '../actions';

export default async function MerchantsAdmin({ searchParams }: { searchParams: Promise<{ status?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  let q = supabase.from('merchants').select('*').order('created_at', { ascending: false });
  if (sp.status) q = q.eq('status', sp.status);
  const { data } = await q;
  return (
    <div className="stack">
      <h1>Merchants</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <table>
        <thead><tr><th>Name</th><th>Contact</th><th>Status</th><th>Applied</th><th>Action</th></tr></thead>
        <tbody>
          {((data ?? []) as Merchant[]).map((m) => (
            <tr key={m.id}>
              <td><strong>{m.display_name}</strong><br /><span className="muted">{m.legal_name}</span></td>
              <td>{m.contact_email}<br />{m.contact_phone}</td>
              <td><span className={`badge ${m.status === 'approved' ? 'success' : m.status === 'pending' ? 'warning' : 'danger'}`}>{m.status}</span>{m.status_reason ? <div className="muted">{m.status_reason}</div> : null}</td>
              <td>{new Date(m.created_at).toLocaleDateString('en-GB')}</td>
              <td>
                <form action={setMerchantStatus} className="row">
                  <input type="hidden" name="id" value={m.id} />
                  <input name="reason" placeholder="Reason (optional)" aria-label="Reason" />
                  {m.status !== 'approved' ? <button className="btn gold" name="status" value="approved">Approve</button> : null}
                  {m.status === 'pending' ? <button className="btn danger" name="status" value="rejected">Reject</button> : null}
                  {m.status === 'approved' ? <button className="btn danger" name="status" value="suspended">Suspend</button> : null}
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
