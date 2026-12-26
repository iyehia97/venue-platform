import type { Merchant } from '@venue/shared';
import { Ltr } from '@/components/Ltr';
import { requireAdmin } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';
import { setMerchantStatus } from '../actions';

export default async function MerchantsAdmin({ searchParams }: { searchParams: Promise<{ status?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { t, date, errorText } = await getI18n();
  let q = supabase.from('merchants').select('*').order('created_at', { ascending: false });
  if (sp.status) q = q.eq('status', sp.status);
  const { data } = await q;
  return (
    <div className="stack">
      <h1>{t('nav.merchants')}</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <table>
        <thead><tr><th>{t('common.name')}</th><th>{t('admin.contact')}</th><th>{t('common.status')}</th><th>{t('admin.applied')}</th><th>{t('admin.action')}</th></tr></thead>
        <tbody>
          {((data ?? []) as Merchant[]).map((m) => (
            <tr key={m.id}>
              <td><strong>{m.display_name}</strong><br /><span className="muted">{m.legal_name}</span></td>
              <td><Ltr>{m.contact_email}</Ltr><br /><Ltr>{m.contact_phone}</Ltr></td>
              <td><span className={`badge ${m.status === 'approved' ? 'success' : m.status === 'pending' ? 'warning' : 'danger'}`}>{t(`merchantStatus.${m.status}`)}</span>{m.status_reason ? <div className="muted"><bdi>{m.status_reason}</bdi></div> : null}</td>
              <td>{date(m.created_at)}</td>
              <td>
                <form action={setMerchantStatus} className="row">
                  <input type="hidden" name="id" value={m.id} />
                  <input name="reason" placeholder={t('common.reasonOptional')} aria-label={t('common.reason')} />
                  {m.status !== 'approved' ? <button className="btn gold" name="status" value="approved">{t('common.approve')}</button> : null}
                  {m.status === 'pending' ? <button className="btn danger" name="status" value="rejected">{t('common.reject')}</button> : null}
                  {m.status === 'approved' ? <button className="btn danger" name="status" value="suspended">{t('common.suspend')}</button> : null}
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
