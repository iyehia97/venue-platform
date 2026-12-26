import { describe, expect, it } from 'vitest';
import type { WorkingHours } from '../types/database';
import { nowInTimezone, openStatus } from './hours';

const h = (day: number, opens: string, closes: string): WorkingHours => ({ id: `${day}-${opens}`, branch_id: 'b', day_of_week: day, opens_at: opens, closes_at: closes });
// 2026-12-26 is a Saturday (day 6). Cairo is UTC+2.
const at = (cairoTime: string) => new Date(`2026-12-26T${cairoTime}:00+02:00`);

describe('openStatus', () => {
  it('reads the venue timezone', () => {
    expect(nowInTimezone('Africa/Cairo', at('21:15'))).toEqual({ day: 6, minutes: 21 * 60 + 15 });
  });
  it('open inside a same-day range', () => {
    expect(openStatus([h(6, '12:00', '23:00')], 'Africa/Cairo', at('20:00'))).toEqual({ open: true, closesAt: '23:00' });
  });
  it('closed before opening, opens later today', () => {
    expect(openStatus([h(6, '18:00', '23:00')], 'Africa/Cairo', at('10:00'))).toEqual({ open: false, opensAt: '18:00', opensToday: true });
  });
  it('closed after closing', () => {
    expect(openStatus([h(6, '12:00', '16:00')], 'Africa/Cairo', at('20:00'))).toEqual({ open: false, opensAt: null, opensToday: false });
  });
  it('overnight range still open after midnight', () => {
    // Friday 22:00 → 03:00, checked Saturday 01:30.
    expect(openStatus([h(5, '22:00', '03:00')], 'Africa/Cairo', at('01:30'))).toEqual({ open: true, closesAt: '03:00' });
  });
  it('overnight range open late on its own day', () => {
    expect(openStatus([h(6, '22:00', '03:00')], 'Africa/Cairo', at('23:30'))).toEqual({ open: true, closesAt: '03:00' });
  });
  it('no hours configured', () => expect(openStatus([], 'Africa/Cairo')).toBeNull());
});
