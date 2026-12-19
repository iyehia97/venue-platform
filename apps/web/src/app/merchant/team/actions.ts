'use server';
import { mutate, str } from '@/lib/actions';

export async function addMember(f: FormData) {
  await mutate('/merchant/team', (s) => s.rpc('add_merchant_user', {
    p_merchant_id: str(f, 'merchant_id'), p_email: str(f, 'email'), p_role: str(f, 'role'), p_branch_ids: f.getAll('branch_id').map(String),
  }));
}

export async function setActive(f: FormData) {
  await mutate('/merchant/team', (s) => s.from('merchant_users').update({ is_active: f.get('active') === 'true' }).eq('id', str(f, 'id')).select('id'));
}
