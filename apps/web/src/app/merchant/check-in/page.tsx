import { parseEntryCode } from '@venue/shared';
import { redirect } from 'next/navigation';
import { getMyBranches, requireMerchant } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';
import { Scanner } from './Scanner';

/**
 * Finds the reservation behind a guest's entry code and opens it; staff then
 * confirm the arrival with the existing "Check in" action. The code can come
 * from the camera, a USB/Bluetooth scanner (types and presses Enter) or by hand.
 */
export default async function CheckInPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  const { supabase } = await requireMerchant();
  const { t } = await getI18n();
  let error: string | null = null;

  if (code) {
    const reference = parseEntryCode(code);
    if (!reference) {
      error = t('checkIn.invalid');
    } else {
      const branches = await getMyBranches();
      const { data, error: failed } = await supabase.from('reservations').select('id')
        .eq('reference', reference).in('branch_id', branches.map((b) => b.id)).maybeSingle();
      if (data) redirect(`/merchant/reservations/${data.id}`);
      error = failed ? t('checkIn.failed') : t('checkIn.notFound', { reference });
    }
  }

  return (
    <div className="stack">
      <h1>{t('checkIn.title')}</h1>
      {error ? <p className="error" role="alert">{error}</p> : null}
      <Scanner labels={{
        scan: t('checkIn.scan'), stop: t('checkIn.stop'), preview: t('checkIn.preview'), invalid: t('checkIn.invalid'), noCamera: t('checkIn.noCamera'),
      }} />
      <form className="row card" method="get">
        <label>{t('checkIn.enterCode')}<input className="ltr" name="code" required placeholder="R-XXXXXXXX" autoComplete="off" autoFocus /></label>
        <button className="btn">{t('checkIn.find')}</button>
      </form>
    </div>
  );
}
