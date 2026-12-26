import type { ReservationStatus } from './status';

/**
 * Entry pass: the QR code a guest shows at the venue.
 *
 * The QR holds only the reservation reference as plain text (e.g. "R-7KQ2MX9A"),
 * so any scanner or an external system (POS) can read it. It grants nothing by
 * itself: check-in still needs a signed-in operator of that branch, and the
 * server validates status and date.
 */
export function hasEntryPass(status: ReservationStatus, endsAt: Date, now: Date = new Date()): boolean {
  return status === 'approved' && now <= endsAt;
}

// Same alphabet as generate_reservation_reference() in the database (no 0/O/1/I).
const REFERENCE = /^R-[A-HJ-NP-Z2-9]{8}$/;

/** Reference from scanned or typed text, or null when it is not one of our codes. */
export function parseEntryCode(text: string | null | undefined): string | null {
  const code = (text ?? '').trim().toUpperCase();
  return REFERENCE.test(code) ? code : null;
}
