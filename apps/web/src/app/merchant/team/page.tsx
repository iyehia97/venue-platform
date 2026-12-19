import { requireMerchant } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { addMember, setActive } from './actions';

interface Member { id: string; merchant_id: string; user_id: string; role: string; is_active: boolean; merchant_user_branches: { branch_id: string }[] }

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase, memberships, user } = await requireMerchant();
  const owned = memberships.filter((m) => m.role === 'owner');
  if (!owned.length) return <div className="card empty">Only owners can manage the team.</div>;
  const [{ data: members }, { data: branches }] = await Promise.all([
    supabase.from('merchant_users').select('id, merchant_id, user_id, role, is_active, merchant_user_branches(branch_id)').in('merchant_id', owned.map((m) => m.merchant_id)),
    supabase.from('branches').select('id, name, merchant_id').in('merchant_id', owned.map((m) => m.merchant_id)).order('name'),
  ]);
  const branchName = new Map(((branches ?? []) as { id: string; name: string }[]).map((b) => [b.id, b.name]));

  return (
    <div className="stack">
      <h1>Team</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <table>
        <thead><tr><th>User</th><th>Role</th><th>Venues</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {((members ?? []) as Member[]).map((m) => (
            <tr key={m.id}>
              <td>{m.user_id === user.id ? 'You' : m.user_id.slice(0, 8)}</td>
              <td>{m.role}</td>
              <td>{m.role === 'staff' ? m.merchant_user_branches.map((b) => branchName.get(b.branch_id)).join(', ') || '—' : 'All venues'}</td>
              <td>{m.is_active ? 'Active' : 'Disabled'}</td>
              <td>{m.role !== 'owner' ? (
                <form action={setActive}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="active" value={String(!m.is_active)} />
                  <button className="btn secondary">{m.is_active ? 'Disable' : 'Enable'}</button></form>
              ) : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={addMember} className="card stack">
        <h2>Add a team member</h2>
        <p className="muted">They need an account first (sign up in the app). Staff only see the venues you tick; managers see all venues.</p>
        <div className="row">
          <label>Company<select name="merchant_id">{owned.map((m) => <option key={m.merchant_id} value={m.merchant_id}>{m.merchants?.display_name}</option>)}</select></label>
          <label>Email<input type="email" name="email" required /></label>
          <label>Role<select name="role"><option value="staff">Staff</option><option value="manager">Manager</option></select></label>
        </div>
        <div className="row">
          {((branches ?? []) as { id: string; name: string }[]).map((b) => (
            <label key={b.id} style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="branch_id" value={b.id} /> {b.name}</label>
          ))}
        </div>
        <div><button className="btn">Add member</button></div>
      </form>
    </div>
  );
}
