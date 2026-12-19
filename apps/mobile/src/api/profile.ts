import type { Profile } from '@venue/shared';
import { supabase } from '@/lib/supabase';

export async function updateProfile(userId: string, patch: Partial<Pick<Profile, 'full_name' | 'phone' | 'locale' | 'notification_prefs'>>) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error) throw error;
}
