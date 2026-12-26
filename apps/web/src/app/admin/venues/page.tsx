import { localized, type Branch } from '@venue/shared';
import { requireAdmin } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';
import { setBranchStatus, setFeatured } from '../actions';

export default async function VenuesAdmin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { t, locale, errorText } = await getI18n();
  const { data } = await supabase.from('branches').select('*, merchants(display_name), venue_categories(name_en, name_ar)').order('name');
  type Row = Branch & { merchants: { display_name: string } | null; venue_categories: { name_en: string; name_ar: string } | null };
  return (
    <div className="stack">
      <h1>{t('nav.venues')}</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <table>
        <thead><tr><th>{t('common.venue')}</th><th>{t('admin.merchant')}</th><th>{t('common.category')}</th><th>{t('common.status')}</th><th>{t('common.rating')}</th><th>{t('admin.featured')}</th><th>{t('admin.moderation')}</th></tr></thead>
        <tbody>
          {((data ?? []) as Row[]).map((b) => (
            <tr key={b.id}>
              <td><strong>{b.name}</strong></td><td>{b.merchants?.display_name}</td><td>{b.venue_categories ? localized(b.venue_categories, 'name', locale) : null}</td>
              <td><span className={`badge ${b.status === 'published' ? 'success' : b.status === 'draft' ? 'neutral' : 'danger'}`}>{t(`venueStatus.${b.status}`)}</span></td>
              <td>{Number(b.rating_avg).toFixed(1)} ({b.rating_count})</td>
              <td>
                <form action={setFeatured} className="row">
                  <input type="hidden" name="id" value={b.id} />
                  <input type="hidden" name="featured" value={String(!b.is_featured)} />
                  {!b.is_featured ? <input type="date" name="until" aria-label={t('admin.featuredUntil')} /> : null}
                  <button className={`btn ${b.is_featured ? 'secondary' : 'gold'}`}>{b.is_featured ? t('admin.unfeature') : t('admin.feature')}</button>
                </form>
              </td>
              <td>
                <form action={setBranchStatus} className="row">
                  <input type="hidden" name="id" value={b.id} />
                  {b.status === 'suspended'
                    ? <button className="btn secondary" name="status" value="published">{t('admin.reinstate')}</button>
                    : <><input name="reason" placeholder={t('common.reason')} aria-label={t('common.reason')} required /><button className="btn danger" name="status" value="suspended">{t('common.suspend')}</button></>}
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
