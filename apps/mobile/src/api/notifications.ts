import type { AppNotification } from '@venue/shared';
import { supabase } from '@/lib/supabase';

export async function listNotifications(): Promise<AppNotification[]> {
  const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return data as AppNotification[];
}

export async function markRead(ids: string[]) {
  if (!ids.length) return;
  const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids);
  if (error) throw error;
}
