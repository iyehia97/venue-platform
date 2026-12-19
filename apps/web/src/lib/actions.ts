import 'server-only';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';

/** Run a mutation as the signed-in user (RLS enforces permissions), then return to `back` with an error code if it failed. */
export async function mutate(back: string, fn: (s: Awaited<ReturnType<typeof createClient>>) => PromiseLike<{ error: { message: string; code?: string } | null; data?: unknown }>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const result = await fn(supabase);
  // RLS turns an unauthorized UPDATE/DELETE into "0 rows" rather than an error; callers add .select('id') so we can detect it.
  const error = result.error ?? (Array.isArray(result.data) && result.data.length === 0 ? { message: 'forbidden' } : null);
  revalidatePath('/', 'layout');
  const sep = back.includes('?') ? '&' : '?';
  if (error) redirect(`${back}${sep}error=${encodeURIComponent(error.code === '42501' ? 'forbidden' : error.message)}`);
  redirect(back);
}

export const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export const optStr = (f: FormData, k: string) => str(f, k) || null;
export const num = (f: FormData, k: string) => (str(f, k) === '' ? null : Number(str(f, k)));
export const bool = (f: FormData, k: string) => f.get(k) === 'on';
