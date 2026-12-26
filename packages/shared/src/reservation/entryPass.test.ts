import { describe, expect, it } from 'vitest';
import { hasEntryPass, parseEntryCode } from './entryPass';
import { RESERVATION_STATUSES } from './status';

const now = new Date('2026-12-26T18:00:00Z');
const later = new Date('2026-12-26T20:00:00Z');

describe('hasEntryPass', () => {
  it('is available only for approved reservations', () => {
    expect(RESERVATION_STATUSES.filter((s) => hasEntryPass(s, later, now))).toEqual(['approved']);
  });
  it('disappears once the reservation has ended', () => {
    expect(hasEntryPass('approved', now, later)).toBe(false);
  });
});

describe('parseEntryCode', () => {
  it('accepts a reference, ignoring case and surrounding whitespace', () => {
    expect(parseEntryCode('R-7KQ2MX9A')).toBe('R-7KQ2MX9A');
    expect(parseEntryCode(' r-7kq2mx9a\n')).toBe('R-7KQ2MX9A');
  });
  it('rejects anything else', () => {
    for (const s of ['', null, undefined, 'https://example.com', 'R-7KQ2MX9', 'R-7KQ2MX9AB', 'R-0KQ2MX9A', 'R-7KQ2MX9A%']) {
      expect(parseEntryCode(s)).toBeNull();
    }
  });
});
