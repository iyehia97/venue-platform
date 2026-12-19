'use server';
import { bool, mutate, num, optStr, str } from '@/lib/actions';
import { fileFrom, removeVenueImage, uploadVenueImage } from '@/lib/storage';

const back = (f: FormData) => `/merchant/menu?branch=${str(f, 'branch_id')}`;

export async function addCategory(f: FormData) {
  await mutate(back(f), (s) => s.from('menu_categories').insert({ branch_id: str(f, 'branch_id'), name: str(f, 'name'), sort_order: num(f, 'sort_order') ?? 0 }));
}
export async function updateCategory(f: FormData) {
  await mutate(back(f), (s) => s.from('menu_categories').update({ name: str(f, 'name'), sort_order: num(f, 'sort_order') ?? 0, is_active: bool(f, 'is_active') }).eq('id', str(f, 'id')).select('id'));
}
export async function deleteCategory(f: FormData) {
  await mutate(back(f), (s) => s.from('menu_categories').delete().eq('id', str(f, 'id')).select('id'));
}
export async function addItem(f: FormData) {
  const file = fileFrom(f, 'image_file');
  await mutate(back(f), async (s) => {
    let imageUrl = optStr(f, 'image_url');
    if (file) {
      const up = await uploadVenueImage(s, str(f, 'branch_id'), file);
      if ('error' in up) return up;
      imageUrl = up.url;
    }
    return s.from('menu_items').insert({
      branch_id: str(f, 'branch_id'), category_id: str(f, 'category_id'), name: str(f, 'name'),
      description: optStr(f, 'description'), price: num(f, 'price'), image_url: imageUrl, sort_order: num(f, 'sort_order') ?? 0,
    });
  });
}
export async function updateItem(f: FormData) {
  const file = fileFrom(f, 'image_file');
  await mutate(back(f), async (s) => {
    let image: { image_url?: string } = {};
    if (file) {
      const up = await uploadVenueImage(s, str(f, 'branch_id'), file);
      if ('error' in up) return up;
      image = { image_url: up.url };
    }
    return s.from('menu_items').update({
      name: str(f, 'name'), description: optStr(f, 'description'), price: num(f, 'price'), sort_order: num(f, 'sort_order') ?? 0, is_active: bool(f, 'is_active'),
      ...image,
    }).eq('id', str(f, 'id')).select('id');
  });
}
export async function deleteItem(f: FormData) {
  await mutate(back(f), async (s) => {
    const del = await s.from('menu_items').delete().eq('id', str(f, 'id')).select('id, image_url');
    if (!del.error && del.data?.[0]) await removeVenueImage(s, del.data[0].image_url);
    return del;
  });
}
