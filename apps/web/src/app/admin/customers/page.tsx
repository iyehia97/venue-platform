import type { Profile } from '@venue/shared';
import { Ltr } from '@/components/Ltr';
import { requireAdmin } from '@/lib/auth';
import { getI18n, labelOr } from '@/lib/i18n';
import { setUserStatus } from '../actions';

export default async function CustomersAdmin({ searchParams }: { searchParams: Promise<{ q?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase, user } = await requireAdmin();
  const { t, locale, errorText } = await getI18n();
  let q = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(200);
  if (sp.q) q = q.or(`full_name.ilike.%${sp.q.replace(/[%,()]/g, '')}%,phone.ilike.%${sp.q.replace(/[%,()]/g, '')}%`);
  const { data } = await q;
  return (
    <div className="stack">
      <h1>{t('admin.users')}</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <form className="row" method="get"><input name="q" defaultValue={sp.q} placeholder={t('admin.searchUsers')} aria-label={t('common.search')} /><button className="btn secondary">{t('common.search')}</button></form>
      <table>
        <thead><tr><th>{t('common.name')}</th><th>{t('common.phone')}</th><th>{t('admin.language')}</th><th>{t('common.status')}</th><th></th></tr></thead>
        <tbody>
          {((data ?? []) as (Profile & { created_at: string })[]).map((p) => (
            <tr key={p.id}>
              <td>{p.full_name ?? '—'}</td><td>{p.phone ? <Ltr>{p.phone}</Ltr> : '—'}</td><td>{labelOr(locale, `language.${p.locale}`, p.locale)}</td>
              <td><span className={`badge ${p.status === 'active' ? 'success' : 'danger'}`}>{t(`accountStatus.${p.status}`)}</span></td>
              <td>{p.id !== user.id ? (
                <form action={setUserStatus} className="row">
                  <input type="hidden" name="id" value={p.id} />
                  {p.status === 'active'
                    ? <><input name="reason" placeholder={t('common.reason')} aria-label={t('common.reason')} required /><button className="btn danger" name="status" value="suspended">{t('common.suspend')}</button></>
                    : <button className="btn secondary" name="status" value="active">{t('admin.activate')}</button>}
                </form>
              ) : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
