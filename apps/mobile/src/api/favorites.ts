import { supabase } from '@/lib/supabase';

export async function listFavoriteIds(): Promise<string[]> {
  const { data, error } = await supabase.from('favorites').select('branch_id').order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((f: { branch_id: string }) => f.branch_id);
}

export async function addFavorite(userId: string, branchId: string) {
  const { error } = await supabase.from('favorites').insert({ user_id: userId, branch_id: branchId });
  if (error && error.code !== '23505') throw error; // already a favorite
}

export async function removeFavorite(userId: string, branchId: string) {
  const { error } = await supabase.from('favorites').delete().eq('user_id', userId).eq('branch_id', branchId);
  if (error) throw error;
}
