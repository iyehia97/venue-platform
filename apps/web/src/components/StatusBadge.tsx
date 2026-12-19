import { statusTone, type ReservationStatus } from '@venue/shared';

const LABEL: Record<ReservationStatus, string> = {
  pending: 'Pending', approved: 'Approved', rejected: 'Rejected', cancelled: 'Cancelled',
  checked_in: 'Checked in', completed: 'Completed', no_show: 'No show', expired: 'Expired',
};

export function StatusBadge({ status }: { status: ReservationStatus }) {
  return <span className={`badge ${statusTone[status]}`}>{LABEL[status]}</span>;
}
