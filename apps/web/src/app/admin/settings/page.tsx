import type { Category } from '@venue/shared';
import { Ltr } from '@/components/Ltr';
import { requireAdmin } from '@/lib/auth';
import { getI18n, labelOr } from '@/lib/i18n';
import { saveCategory, saveSetting } from '../actions';

export default async function SettingsAdmin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { t, locale, errorText } = await getI18n();
  const [{ data: cats }, { data: settings }] = await Promise.all([
    supabase.from('venue_categories').select('*').order('sort_order'),
    supabase.from('platform_settings').select('*').order('key'),
  ]);
  return (
    <div className="stack">
      <h1>{t('nav.categoriesSettings')}</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <section className="card stack">
        <h2>{t('admin.venueCategories')}</h2>
        {[...((cats ?? []) as (Category & { is_active: boolean })[]), null].map((c) => (
          <form key={c?.id ?? 'new'} action={saveCategory} className="row">
            <input type="hidden" name="id" value={c?.id ?? ''} />
            <input name="slug" defaultValue={c?.slug} placeholder="slug" required pattern="[a-z0-9-]+" className="ltr" aria-label={t('admin.slug')} />
            <input name="name_en" defaultValue={c?.name_en} placeholder={t('admin.nameEn')} dir="ltr" required aria-label={t('admin.nameEn')} />
            <input name="name_ar" defaultValue={c?.name_ar} placeholder={t('admin.nameAr')} dir="rtl" required aria-label={t('admin.nameAr')} />
            <input name="sort_order" type="number" defaultValue={c?.sort_order ?? 0} style={{ width: 70 }} aria-label={t('common.order')} />
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="is_active" defaultChecked={c?.is_active ?? true} /> {t('common.active')}</label>
            <button className="btn secondary">{c ? t('common.save') : t('admin.addCategory')}</button>
          </form>
        ))}
      </section>
      <section className="card stack">
        <h2>{t('admin.platformSettings')}</h2>
        {((settings ?? []) as { key: string; value: unknown; description: string | null }[]).map((s) => (
          <form key={s.key} action={saveSetting} className="row">
            <input type="hidden" name="key" value={s.key} />
            <label style={{ flex: 1 }}><Ltr>{s.key}</Ltr><span className="muted" style={{ fontWeight: 400 }}>{labelOr(locale, `setting.${s.key}`, s.description ?? '')}</span>
              <input className="ltr" name="value" defaultValue={JSON.stringify(s.value)} /></label>
            <button className="btn secondary">{t('common.save')}</button>
          </form>
        ))}
      </section>
    </div>
  );
}
