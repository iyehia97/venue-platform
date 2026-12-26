import { parseEntryCode } from '@venue/shared';
import { redirect } from 'next/navigation';
import { getMyBranches, requireMerchant } from '@/lib/auth';
import { Scanner } from './Scanner';

/**
 * Finds the reservation behind a guest's entry code and opens it; staff then
 * confirm the arrival with the existing "Check in" action. The code can come
 * from the camera, a USB/Bluetooth scanner (types and presses Enter) or by hand.
 */
export default async function CheckInPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  const { supabase } = await requireMerchant();
  let error: string | null = null;

  if (code) {
    const reference = parseEntryCode(code);
    if (!reference) {
      error = 'This is not a reservation code.';
    } else {
      const branches = await getMyBranches();
      const { data, error: failed } = await supabase.from('reservations').select('id')
        .eq('reference', reference).in('branch_id', branches.map((b) => b.id)).maybeSingle();
      if (data) redirect(`/merchant/reservations/${data.id}`);
      error = failed ? 'Could not look up the code. Please try again.' : `No reservation ${reference} at your venues.`;
    }
  }

  return (
    <div className="stack">
      <h1>Scan entry code</h1>
      {error ? <p className="error" role="alert">{error}</p> : null}
      <Scanner />
      <form className="row card" method="get">
        <label>Or enter the code<input name="code" required placeholder="R-XXXXXXXX" autoComplete="off" autoFocus /></label>
        <button className="btn">Find reservation</button>
      </form>
    </div>
  );
}
