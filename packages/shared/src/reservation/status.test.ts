import { describe, expect, it } from 'vitest';
import { canTransition, customerActions, isConfirmed, isTerminal, merchantActions, reservationTab } from './status';

const policy = { cancellationCutoffMinutes: 120, modificationCutoffMinutes: 180, allowCustomerModification: true, noShowGraceMinutes: 30 };
const now = new Date('2026-12-20T12:00:00Z');
const inHours = (h: number) => new Date(now.getTime() + h * 3600_000);

describe('transitions', () => {
  it('mirrors server rules', () => {
    expect(canTransition('pending', 'approved')).toBe(true);
    expect(canTransition('approved', 'pending')).toBe(false);
    expect(canTransition('checked_in', 'completed')).toBe(true);
    expect(canTransition('rejected', 'approved')).toBe(false);
  });
  it('terminal statuses', () => {
    for (const s of ['rejected', 'cancelled', 'completed', 'no_show', 'expired'] as const) expect(isTerminal(s)).toBe(true);
    expect(isTerminal('pending')).toBe(false);
  });
  it('pending is never confirmed', () => {
    expect(isConfirmed('pending')).toBe(false);
    expect(isConfirmed('approved')).toBe(true);
  });
});

describe('customerActions', () => {
  it('pending can be cancelled but not modified', () => {
    expect(customerActions({ status: 'pending', startsAt: inHours(1) }, policy, now)).toEqual(['cancel']);
  });
  it('approved far ahead can cancel and modify', () => {
    expect(customerActions({ status: 'approved', startsAt: inHours(24) }, policy, now)).toEqual(['cancel', 'modify']);
  });
  it('approved inside cancellation cutoff must contact venue', () => {
    expect(customerActions({ status: 'approved', startsAt: inHours(1) }, policy, now)).toEqual(['contact_venue']);
  });
  it('no modify while one is pending or when disabled', () => {
    expect(customerActions({ status: 'approved', startsAt: inHours(24), hasPendingModification: true }, policy, now)).toEqual(['cancel']);
    expect(customerActions({ status: 'approved', startsAt: inHours(24) }, { ...policy, allowCustomerModification: false }, now)).toEqual(['cancel']);
  });
  it('completed without review can review', () => {
    expect(customerActions({ status: 'completed', startsAt: inHours(-5) }, policy, now)).toEqual(['review']);
    expect(customerActions({ status: 'completed', startsAt: inHours(-5), hasReview: true }, policy, now)).toEqual([]);
  });
});

describe('merchantActions', () => {
  const base = { reservationDate: '2026-12-20', localToday: '2026-12-20', endsAt: inHours(3) };
  it('pending', () => {
    expect(merchantActions({ ...base, status: 'pending', startsAt: inHours(1) }, policy, now)).toEqual(['approve', 'reject', 'cancel']);
    expect(merchantActions({ ...base, status: 'pending', startsAt: inHours(-1) }, policy, now)).toEqual(['reject', 'cancel']);
  });
  it('approved on the day offers check-in, no-show only after grace', () => {
    expect(merchantActions({ ...base, status: 'approved', startsAt: inHours(1) }, policy, now)).toEqual(['check_in', 'cancel']);
    expect(merchantActions({ ...base, status: 'approved', startsAt: inHours(-1) }, policy, now)).toEqual(['check_in', 'cancel', 'no_show']);
  });
  it('approved on a future day offers no check-in', () => {
    expect(merchantActions({ ...base, reservationDate: '2026-12-22', status: 'approved', startsAt: inHours(48), endsAt: inHours(50) }, policy, now)).toEqual(['cancel']);
  });
});

describe('reservationTab', () => {
  it('groups statuses', () => {
    expect(reservationTab('pending', inHours(5), now)).toBe('pending');
    expect(reservationTab('approved', inHours(5), now)).toBe('upcoming');
    expect(reservationTab('approved', inHours(-5), now)).toBe('past');
    expect(reservationTab('expired', inHours(-5), now)).toBe('rejected');
    expect(reservationTab('completed', inHours(-5), now)).toBe('past');
  });
});
