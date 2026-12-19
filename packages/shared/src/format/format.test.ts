import { describe, expect, it } from 'vitest';
import { addDays, distanceKm, formatMoney, priceLevelLabel, todayInTimezone } from './index';
import { reservationRequestSchema, toCreateReservationArgs } from '../validation';
import { toAppErrorCode } from '../reservation/errors';

describe('format', () => {
  it('money', () => {
    expect(formatMoney(850, 'EGP', 'en')).toContain('850');
    expect(formatMoney(null, 'EGP', 'en')).toBe('');
  });
  it('price level', () => expect(priceLevelLabel(3)).toBe('$$$'));
  it('dates in venue timezone', () => {
    expect(todayInTimezone('Africa/Cairo', new Date('2026-12-19T23:30:00Z'))).toBe('2026-12-20');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('distance', () => {
    expect(Math.round(distanceKm({ lat: 30.0626, lng: 31.2197 }, { lat: 29.9602, lng: 31.2569 }))).toBe(12);
  });
});

describe('validation', () => {
  const valid = {
    branchId: '8d4f1c2a-1111-4111-8111-111111111111', date: '2026-12-25', time: '20:00', partySize: 4,
    contactName: 'Salma', contactPhone: '+201000000005', policyAcknowledged: true as const, idempotencyKey: 'abcdefgh123',
  };
  it('accepts a valid request and maps RPC args', () => {
    const parsed = reservationRequestSchema.parse(valid);
    expect(toCreateReservationArgs(parsed).p_seating_preference).toBe('no_preference');
  });
  it('rejects missing policy acknowledgement and bad input', () => {
    expect(reservationRequestSchema.safeParse({ ...valid, policyAcknowledged: false }).success).toBe(false);
    expect(reservationRequestSchema.safeParse({ ...valid, partySize: 0 }).success).toBe(false);
    expect(reservationRequestSchema.safeParse({ ...valid, contactPhone: 'abc' }).success).toBe(false);
  });
});

describe('errors', () => {
  it('maps server codes', () => {
    expect(toAppErrorCode({ message: 'slot_full', code: 'P0001' })).toBe('slot_full');
    expect(toAppErrorCode({ message: 'permission denied', code: '42501' })).toBe('forbidden');
    expect(toAppErrorCode(new TypeError('Network request failed'))).toBe('network');
    expect(toAppErrorCode({ message: 'weird' })).toBe('generic');
  });
});
