import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/auth';
import { mutate, str } from '@/lib/actions';
import { getI18n } from '@/lib/i18n';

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
  const { t, errorText } = await getI18n();
  return (
    <div className="stack" style={{ maxWidth: 560 }}>
      <h1>{t('apply.title')}</h1>
      <p className="muted">{t('apply.hint')}</p>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <form action={register} className="card stack">
        <label>{t('apply.legalName')}<input name="legal_name" required minLength={2} /></label>
        <label>{t('apply.displayName')}<input name="display_name" required minLength={2} /></label>
        <label>{t('apply.contactEmail')}<input name="contact_email" type="email" required defaultValue={v.user.email ?? ''} /></label>
        <label>{t('apply.contactPhone')}<input name="contact_phone" type="tel" required /></label>
        <button className="btn">{t('apply.submit')}</button>
      </form>
    </div>
  );
}
