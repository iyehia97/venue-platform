/**
 * Reservation lifecycle rules shared by the customer app and dashboards.
 *
 * IMPORTANT: these helpers only decide what the UI offers. The database
 * functions (supabase/migrations/*_reservation_engine.sql) are the source of
 * truth and re-validate every transition on the server.
 */

export const RESERVATION_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'cancelled',
  'checked_in',
  'completed',
  'no_show',
  'expired',
] as const;

export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const TERMINAL_STATUSES: readonly ReservationStatus[] = [
  'rejected',
  'cancelled',
  'completed',
  'no_show',
  'expired',
];

/** Allowed transitions (mirrors the server). */
export const TRANSITIONS: Readonly<Record<ReservationStatus, readonly ReservationStatus[]>> = {
  pending: ['approved', 'rejected', 'cancelled', 'expired'],
  approved: ['cancelled', 'checked_in', 'no_show'],
  checked_in: ['completed'],
  rejected: [],
  cancelled: [],
  completed: [],
  no_show: [],
  expired: [],
};

export function canTransition(from: ReservationStatus, to: ReservationStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isTerminal(status: ReservationStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

/** Only these statuses may ever be shown to a customer as "confirmed". */
export function isConfirmed(status: ReservationStatus): boolean {
  return status === 'approved' || status === 'checked_in' || status === 'completed';
}

export interface ReservationTiming {
  status: ReservationStatus;
  startsAt: Date;
}

export interface PolicyTiming {
  cancellationCutoffMinutes: number;
  modificationCutoffMinutes: number;
  allowCustomerModification: boolean;
  noShowGraceMinutes: number;
}

const minutes = (n: number) => n * 60_000;

export type CustomerAction = 'cancel' | 'modify' | 'review' | 'contact_venue';

/** Actions the customer app should offer for a reservation. */
export function customerActions(
  r: ReservationTiming & { hasReview?: boolean; hasPendingModification?: boolean },
  policy: PolicyTiming,
  now: Date = new Date(),
): CustomerAction[] {
  const actions: CustomerAction[] = [];
  const msToStart = r.startsAt.getTime() - now.getTime();

  if (r.status === 'pending') actions.push('cancel');
  if (r.status === 'approved') {
    if (msToStart > minutes(policy.cancellationCutoffMinutes)) actions.push('cancel');
    if (
      policy.allowCustomerModification &&
      !r.hasPendingModification &&
      msToStart > minutes(policy.modificationCutoffMinutes)
    ) {
      actions.push('modify');
    }
    if (msToStart <= minutes(policy.cancellationCutoffMinutes) && msToStart > 0) {
      actions.push('contact_venue');
    }
  }
  if (r.status === 'completed' && !r.hasReview) actions.push('review');
  return actions;
}

export type MerchantAction = 'approve' | 'reject' | 'cancel' | 'check_in' | 'complete' | 'no_show';

/** Actions the merchant dashboard should offer for a reservation. */
export function merchantActions(
  r: ReservationTiming & { reservationDate: string; localToday: string; endsAt: Date },
  policy: Pick<PolicyTiming, 'noShowGraceMinutes'>,
  now: Date = new Date(),
): MerchantAction[] {
  switch (r.status) {
    case 'pending':
      return r.startsAt > now ? ['approve', 'reject', 'cancel'] : ['reject', 'cancel'];
    case 'approved': {
      const actions: MerchantAction[] = ['cancel'];
      if (r.localToday >= r.reservationDate && now <= r.endsAt) actions.unshift('check_in');
      if (now.getTime() >= r.startsAt.getTime() + minutes(policy.noShowGraceMinutes)) actions.push('no_show');
      return actions;
    }
    case 'checked_in':
      return ['complete'];
    default:
      return [];
  }
}

/** Tabs on the customer "My Reservations" screen. */
export type ReservationTab = 'upcoming' | 'pending' | 'past' | 'cancelled' | 'rejected';

export function reservationTab(status: ReservationStatus, startsAt: Date, now: Date = new Date()): ReservationTab {
  switch (status) {
    case 'pending':
      return 'pending';
    case 'approved':
    case 'checked_in':
      return startsAt >= now || status === 'checked_in' ? 'upcoming' : 'past';
    case 'cancelled':
      return 'cancelled';
    case 'rejected':
    case 'expired':
      return 'rejected';
    default:
      return 'past';
  }
}
