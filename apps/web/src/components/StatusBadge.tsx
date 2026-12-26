import { statusTone, type ReservationStatus } from '@venue/shared';
import { getI18n } from '@/lib/i18n';

export async function StatusBadge({ status }: { status: ReservationStatus }) {
  const { t } = await getI18n();
  return <span className={`badge ${statusTone[status]}`}>{t(`reservationStatus.${status}`)}</span>;
}
