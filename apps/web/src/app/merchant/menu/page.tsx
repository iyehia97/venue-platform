import type { MenuCategory, MenuItem } from '@venue/shared';
import { BranchPicker } from '@/components/BranchPicker';
import { getMyBranches, requireManager } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';
import { addCategory, addItem, deleteCategory, deleteItem, updateCategory, updateItem } from './actions';

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ branch?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireManager();
  const { t, errorText } = await getI18n();
  const branches = await getMyBranches({ manageOnly: true });
  const b = branches.find((x) => x.id === sp.branch) ?? branches[0];
  if (!b) return <div className="card empty">{t('common.createVenueFirst')}</div>;
  const [{ data: cats }, { data: items }] = await Promise.all([
    supabase.from('menu_categories').select('*').eq('branch_id', b.id).order('sort_order'),
    supabase.from('menu_items').select('*').eq('branch_id', b.id).order('sort_order'),
  ]);
  const hidden = <input type="hidden" name="branch_id" value={b.id} />;

  return (
    <div className="stack">
      <h1>{t('menu.title')}</h1>
      <p className="muted">{t('menu.hint')}</p>
      <BranchPicker branches={branches} current={b.id} path="/merchant/menu" />
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      {((cats ?? []) as MenuCategory[]).map((c) => (
        <section key={c.id} className="card stack">
          <form action={updateCategory} className="row">{hidden}<input type="hidden" name="id" value={c.id} />
            <label>{t('common.category')}<input name="name" defaultValue={c.name} required /></label>
            <label>{t('common.order')}<input type="number" name="sort_order" defaultValue={c.sort_order} style={{ width: 80 }} /></label>
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="is_active" defaultChecked={c.is_active} /> {t('common.visible')}</label>
            <button className="btn secondary">{t('common.save')}</button>
            <button className="btn danger" formAction={deleteCategory}>{t('menu.deleteCategory')}</button>
          </form>
          <table>
            <thead><tr><th>{t('menu.item')}</th><th>{t('common.description')}</th><th>{t('menu.priceIn', { currency: b.currency_code })}</th><th>{t('common.order')}</th><th>{t('common.visible')}</th><th>{t('menu.photo')}</th></tr></thead>
            <tbody>
              {((items ?? []) as MenuItem[]).filter((i) => i.category_id === c.id).map((i) => (
                <tr key={i.id}>
                  <td colSpan={6}>
                    <form action={updateItem} className="row">{hidden}<input type="hidden" name="id" value={i.id} />
                      {i.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={i.image_url} alt="" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6 }} />
                      ) : null}
                      <input name="name" defaultValue={i.name} required aria-label={t('menu.itemName')} />
                      <input name="description" defaultValue={i.description ?? ''} aria-label={t('common.description')} style={{ flex: 1 }} />
                      <input type="number" min={0} step="0.01" name="price" defaultValue={i.price ?? ''} aria-label={t('common.price')} style={{ width: 110 }} />
                      <input type="number" name="sort_order" defaultValue={i.sort_order} aria-label={t('common.order')} style={{ width: 70 }} />
                      <input type="checkbox" name="is_active" defaultChecked={i.is_active} aria-label={t('common.visible')} />
                      <input type="file" name="image_file" accept="image/jpeg,image/png,image/webp" aria-label={t('menu.replacePhoto', { name: i.name })} style={{ width: 190 }} />
                      <button className="btn secondary">{t('common.save')}</button>
                      <button className="btn danger" formAction={deleteItem}>{t('common.delete')}</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <form action={addItem} className="row">{hidden}<input type="hidden" name="category_id" value={c.id} />
            <input name="name" placeholder={t('menu.newItemName')} required aria-label={t('menu.newItemName')} />
            <input name="description" placeholder={t('common.description')} aria-label={t('common.description')} style={{ flex: 1 }} />
            <input type="number" min={0} step="0.01" name="price" placeholder={t('common.price')} aria-label={t('common.price')} style={{ width: 110 }} />
            <input type="file" name="image_file" accept="image/jpeg,image/png,image/webp" aria-label={t('menu.itemPhoto')} style={{ width: 190 }} />
            <button className="btn secondary">{t('menu.addItem')}</button>
          </form>
        </section>
      ))}
      <form action={addCategory} className="card row">{hidden}
        <label>{t('menu.newCategory')}<input name="name" required /></label>
        <label>{t('common.order')}<input type="number" name="sort_order" defaultValue={0} style={{ width: 80 }} /></label>
        <button className="btn">{t('menu.addCategory')}</button>
      </form>
    </div>
  );
}
