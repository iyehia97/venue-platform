import type { MenuCategory, MenuItem } from '@venue/shared';
import { BranchPicker } from '@/components/BranchPicker';
import { getMyBranches, requireManager } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { addCategory, addItem, deleteCategory, deleteItem, updateCategory, updateItem } from './actions';

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ branch?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireManager();
  const branches = await getMyBranches({ manageOnly: true });
  const b = branches.find((x) => x.id === sp.branch) ?? branches[0];
  if (!b) return <div className="card empty">Create a venue first.</div>;
  const [{ data: cats }, { data: items }] = await Promise.all([
    supabase.from('menu_categories').select('*').eq('branch_id', b.id).order('sort_order'),
    supabase.from('menu_items').select('*').eq('branch_id', b.id).order('sort_order'),
  ]);
  const hidden = <input type="hidden" name="branch_id" value={b.id} />;

  return (
    <div className="stack">
      <h1>Menu</h1>
      <p className="muted">Menus are for information only. Guests cannot order through the app.</p>
      <BranchPicker branches={branches} current={b.id} path="/merchant/menu" />
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      {((cats ?? []) as MenuCategory[]).map((c) => (
        <section key={c.id} className="card stack">
          <form action={updateCategory} className="row">{hidden}<input type="hidden" name="id" value={c.id} />
            <label>Category<input name="name" defaultValue={c.name} required /></label>
            <label>Order<input type="number" name="sort_order" defaultValue={c.sort_order} style={{ width: 80 }} /></label>
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="is_active" defaultChecked={c.is_active} /> Visible</label>
            <button className="btn secondary">Save</button>
            <button className="btn danger" formAction={deleteCategory}>Delete category</button>
          </form>
          <table>
            <thead><tr><th>Item</th><th>Description</th><th>Price ({b.currency_code})</th><th>Order</th><th>Visible</th><th>Photo</th></tr></thead>
            <tbody>
              {((items ?? []) as MenuItem[]).filter((i) => i.category_id === c.id).map((i) => (
                <tr key={i.id}>
                  <td colSpan={6}>
                    <form action={updateItem} className="row">{hidden}<input type="hidden" name="id" value={i.id} />
                      {i.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={i.image_url} alt="" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6 }} />
                      ) : null}
                      <input name="name" defaultValue={i.name} required aria-label="Item name" />
                      <input name="description" defaultValue={i.description ?? ''} aria-label="Description" style={{ flex: 1 }} />
                      <input type="number" min={0} step="0.01" name="price" defaultValue={i.price ?? ''} aria-label="Price" style={{ width: 110 }} />
                      <input type="number" name="sort_order" defaultValue={i.sort_order} aria-label="Order" style={{ width: 70 }} />
                      <input type="checkbox" name="is_active" defaultChecked={i.is_active} aria-label="Visible" />
                      <input type="file" name="image_file" accept="image/jpeg,image/png,image/webp" aria-label={`Replace photo for ${i.name}`} style={{ width: 190 }} />
                      <button className="btn secondary">Save</button>
                      <button className="btn danger" formAction={deleteItem}>Delete</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <form action={addItem} className="row">{hidden}<input type="hidden" name="category_id" value={c.id} />
            <input name="name" placeholder="New item name" required aria-label="New item name" />
            <input name="description" placeholder="Description" aria-label="Description" style={{ flex: 1 }} />
            <input type="number" min={0} step="0.01" name="price" placeholder="Price" aria-label="Price" style={{ width: 110 }} />
            <input type="file" name="image_file" accept="image/jpeg,image/png,image/webp" aria-label="Item photo (optional)" style={{ width: 190 }} />
            <button className="btn secondary">Add item</button>
          </form>
        </section>
      ))}
      <form action={addCategory} className="card row">{hidden}
        <label>New category<input name="name" required /></label>
        <label>Order<input type="number" name="sort_order" defaultValue={0} style={{ width: 80 }} /></label>
        <button className="btn">Add category</button>
      </form>
    </div>
  );
}
