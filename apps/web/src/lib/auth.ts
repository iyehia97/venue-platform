import 'server-only';
import type { MerchantRole, MerchantStatus } from '@venue/shared';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createClient } from './supabase/server';

export interface Membership {
  id: string;
  merchant_id: string;
  role: MerchantRole;
  merchants: { id: string; display_name: string; status: MerchantStatus } | null;
}

/** Who is signed in and what they may access. Every page/action re-checks on the server; RLS checks again in the DB. */
export const getViewer = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, isAdmin: false, memberships: [] as Membership[] };
  const [admin, members] = await Promise.all([
    supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
    supabase.from('merchant_users').select('id, merchant_id, role, merchants(id, display_name, status)').eq('user_id', user.id).eq('is_active', true),
  ]);
  return { supabase, user, isAdmin: Boolean(admin.data), memberships: (members.data ?? []) as unknown as Membership[] };
});

export async function requireMerchant() {
  const v = await getViewer();
  if (!v.user) redirect('/login');
  if (v.memberships.length === 0) redirect('/merchant/apply');
  return { ...v, user: v.user };
}

export async function requireAdmin() {
  const v = await getViewer();
  if (!v.user) redirect('/login');
  if (!v.isAdmin) redirect('/');
  return { ...v, user: v.user };
}

export const isManager = (m: Membership[]) => m.some((x) => x.role === 'owner' || x.role === 'manager');
export const isOwner = (m: Membership[], merchantId: string) => m.some((x) => x.merchant_id === merchantId && x.role === 'owner');

/**
 * Branches this user works on: all branches of merchants where they are owner/manager,
 * plus explicitly assigned branches for staff. (Public venues of other merchants are
 * readable through RLS too, so pages must never list "all readable branches".)
 */
export async function getMyBranches(opts: { manageOnly?: boolean } = {}) {
  const { supabase, memberships } = await requireMerchant();
  const managedMerchants = memberships.filter((m) => m.role !== 'staff').map((m) => m.merchant_id);
  const staffIds = memberships.filter((m) => m.role === 'staff').map((m) => m.id);
  const ids = new Set<string>();
  const out: { id: string; name: string; currency_code: string; merchant_id: string }[] = [];
  if (managedMerchants.length) {
    const { data } = await supabase.from('branches').select('id, name, currency_code, merchant_id').in('merchant_id', managedMerchants).order('name');
    for (const b of data ?? []) if (!ids.has(b.id)) { ids.add(b.id); out.push(b); }
  }
  if (!opts.manageOnly && staffIds.length) {
    const { data } = await supabase.from('merchant_user_branches').select('branches(id, name, currency_code, merchant_id)').in('merchant_user_id', staffIds);
    for (const row of (data ?? []) as unknown as { branches: (typeof out)[number] | null }[]) {
      if (row.branches && !ids.has(row.branches.id)) { ids.add(row.branches.id); out.push(row.branches); }
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** Pages that change venue configuration are for owners/managers only. */
export async function requireManager() {
  const v = await requireMerchant();
  if (!isManager(v.memberships)) redirect('/merchant');
  return v;
}
