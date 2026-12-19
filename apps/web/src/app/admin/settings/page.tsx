import type { Category } from '@venue/shared';
import { requireAdmin } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { saveCategory, saveSetting } from '../actions';

export default async function SettingsAdmin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const [{ data: cats }, { data: settings }] = await Promise.all([
    supabase.from('venue_categories').select('*').order('sort_order'),
    supabase.from('platform_settings').select('*').order('key'),
  ]);
  return (
    <div className="stack">
      <h1>Categories & settings</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <section className="card stack">
        <h2>Venue categories</h2>
        {[...((cats ?? []) as (Category & { is_active: boolean })[]), null].map((c) => (
          <form key={c?.id ?? 'new'} action={saveCategory} className="row">
            <input type="hidden" name="id" value={c?.id ?? ''} />
            <input name="slug" defaultValue={c?.slug} placeholder="slug" required pattern="[a-z0-9-]+" aria-label="Slug" />
            <input name="name_en" defaultValue={c?.name_en} placeholder="English name" required aria-label="English name" />
            <input name="name_ar" defaultValue={c?.name_ar} placeholder="الاسم بالعربي" dir="rtl" required aria-label="Arabic name" />
            <input name="sort_order" type="number" defaultValue={c?.sort_order ?? 0} style={{ width: 70 }} aria-label="Order" />
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="is_active" defaultChecked={c?.is_active ?? true} /> Active</label>
            <button className="btn secondary">{c ? 'Save' : 'Add category'}</button>
          </form>
        ))}
      </section>
      <section className="card stack">
        <h2>Platform settings</h2>
        {((settings ?? []) as { key: string; value: unknown; description: string | null }[]).map((s) => (
          <form key={s.key} action={saveSetting} className="row">
            <input type="hidden" name="key" value={s.key} />
            <label style={{ flex: 1 }}>{s.key}<span className="muted" style={{ fontWeight: 400 }}>{s.description}</span>
              <input name="value" defaultValue={JSON.stringify(s.value)} /></label>
            <button className="btn secondary">Save</button>
          </form>
        ))}
      </section>
    </div>
  );
}
