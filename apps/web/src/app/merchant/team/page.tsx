import type { MerchantRole } from '@venue/shared';
import { Ltr } from '@/components/Ltr';
import { requireMerchant } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';
import { addMember, setActive } from './actions';

interface Member { id: string; merchant_id: string; user_id: string; role: MerchantRole; is_active: boolean; merchant_user_branches: { branch_id: string }[] }

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase, memberships, user } = await requireMerchant();
  const { t, errorText } = await getI18n();
  const owned = memberships.filter((m) => m.role === 'owner');
  if (!owned.length) return <div className="card empty">{t('team.ownersOnly')}</div>;
  const [{ data: members }, { data: branches }] = await Promise.all([
    supabase.from('merchant_users').select('id, merchant_id, user_id, role, is_active, merchant_user_branches(branch_id)').in('merchant_id', owned.map((m) => m.merchant_id)),
    supabase.from('branches').select('id, name, merchant_id').in('merchant_id', owned.map((m) => m.merchant_id)).order('name'),
  ]);
  const branchName = new Map(((branches ?? []) as { id: string; name: string }[]).map((b) => [b.id, b.name]));

  return (
    <div className="stack">
      <h1>{t('team.title')}</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <table>
        <thead><tr><th>{t('team.user')}</th><th>{t('team.role')}</th><th>{t('venues.title')}</th><th>{t('common.status')}</th><th></th></tr></thead>
        <tbody>
          {((members ?? []) as Member[]).map((m) => (
            <tr key={m.id}>
              <td>{m.user_id === user.id ? t('common.you') : <Ltr>{m.user_id.slice(0, 8)}</Ltr>}</td>
              <td>{t(`role.${m.role}`)}</td>
              <td>{m.role === 'staff' ? m.merchant_user_branches.map((b) => branchName.get(b.branch_id)).join(', ') || '—' : t('common.allVenues')}</td>
              <td>{m.is_active ? t('common.active') : t('team.disabled')}</td>
              <td>{m.role !== 'owner' ? (
                <form action={setActive}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="active" value={String(!m.is_active)} />
                  <button className="btn secondary">{m.is_active ? t('team.disable') : t('team.enable')}</button></form>
              ) : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <form action={addMember} className="card stack">
        <h2>{t('team.addTitle')}</h2>
        <p className="muted">{t('team.addHint')}</p>
        <div className="row">
          <label>{t('common.company')}<select name="merchant_id">{owned.map((m) => <option key={m.merchant_id} value={m.merchant_id}>{m.merchants?.display_name}</option>)}</select></label>
          <label>{t('common.email')}<input type="email" name="email" required /></label>
          <label>{t('team.role')}<select name="role"><option value="staff">{t('role.staff')}</option><option value="manager">{t('role.manager')}</option></select></label>
        </div>
        <div className="row">
          {((branches ?? []) as { id: string; name: string }[]).map((b) => (
            <label key={b.id} style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="branch_id" value={b.id} /> {b.name}</label>
          ))}
        </div>
        <div><button className="btn">{t('team.addMember')}</button></div>
      </form>
    </div>
  );
}
