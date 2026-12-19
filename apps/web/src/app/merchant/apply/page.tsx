import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/auth';
import { mutate, str } from '@/lib/actions';
import { errorText } from '@/lib/errors';

async function register(f: FormData) {
  'use server';
  await mutate('/merchant', (s) => s.rpc('register_merchant', {
    p_legal_name: str(f, 'legal_name'), p_display_name: str(f, 'display_name'),
    p_contact_email: str(f, 'contact_email'), p_contact_phone: str(f, 'contact_phone'), p_country_code: 'EG',
  }));
}

export default async function ApplyPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const v = await getViewer();
  if (!v.user) redirect('/login');
  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      <h1>Register your business</h1>
      <p className="muted">After you apply, our team reviews your account. You can prepare your venues meanwhile; they go live once approved.</p>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <form action={register} className="card stack">
        <label>Legal company name<input name="legal_name" required minLength={2} /></label>
        <label>Display name<input name="display_name" required minLength={2} /></label>
        <label>Contact email<input name="contact_email" type="email" required defaultValue={v.user.email ?? ''} /></label>
        <label>Contact phone<input name="contact_phone" required /></label>
        <button className="btn">Submit application</button>
      </form>
    </div>
  );
}
