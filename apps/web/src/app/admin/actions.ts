'use server';
import { mutate, optStr, str } from '@/lib/actions';

// Every admin action goes through an audited SECURITY DEFINER function that re-checks admin rights.
export async function setMerchantStatus(f: FormData) {
  await mutate('/admin/merchants', (s) => s.rpc('admin_set_merchant_status', { p_merchant_id: str(f, 'id'), p_status: str(f, 'status'), p_reason: optStr(f, 'reason') }));
}
export async function setBranchStatus(f: FormData) {
  await mutate('/admin/venues', (s) => s.rpc('admin_set_branch_status', { p_branch_id: str(f, 'id'), p_status: str(f, 'status'), p_reason: optStr(f, 'reason') }));
}
export async function setFeatured(f: FormData) {
  await mutate('/admin/venues', (s) => s.rpc('admin_set_featured', { p_branch_id: str(f, 'id'), p_featured: f.get('featured') === 'true', p_until: optStr(f, 'until') }));
}
export async function setUserStatus(f: FormData) {
  await mutate('/admin/customers', (s) => s.rpc('admin_set_user_status', { p_user_id: str(f, 'id'), p_status: str(f, 'status'), p_reason: optStr(f, 'reason') }));
}
export async function moderateReview(f: FormData) {
  await mutate('/admin/reviews', (s) => s.rpc('admin_moderate_review', { p_review_id: str(f, 'id'), p_status: str(f, 'status'), p_reason: optStr(f, 'reason') }));
}
export async function saveCategory(f: FormData) {
  const id = str(f, 'id');
  const row = { slug: str(f, 'slug'), name_en: str(f, 'name_en'), name_ar: str(f, 'name_ar'), sort_order: Number(str(f, 'sort_order') || 0), is_active: f.get('is_active') === 'on' };
  await mutate('/admin/settings', (s) => (id ? s.from('venue_categories').update(row).eq('id', id) : s.from('venue_categories').insert(row)));
}
export async function saveSetting(f: FormData) {
  let value: unknown;
  try { value = JSON.parse(str(f, 'value')); } catch { value = str(f, 'value'); }
  await mutate('/admin/settings', (s) => s.from('platform_settings').update({ value }).eq('key', str(f, 'key')).select('key'));
}
