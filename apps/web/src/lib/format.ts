import type { Locale } from '@venue/shared';

/**
 * Date and time formatting for the dashboards. Arabic uses Western digits (0-9) so that
 * dates match the numbers in the tables and in the browser's own date and number inputs.
 */
export function dashboardFormat(locale: Locale) {
  const ar = locale === 'ar';
  const tag = ar ? 'ar-EG-u-nu-latn' : 'en-GB';
  const utcDay = (iso: string) => new Date(`${iso}T00:00:00Z`);
  return {
    /** Venue-local date (YYYY-MM-DD) in tables. English keeps the ISO form. */
    day: (iso: string) => (ar ? utcDay(iso).toLocaleDateString(tag, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : iso),
    /** Calendar column heading, e.g. "Fri, 25 Dec". */
    dayHeading: (iso: string) => utcDay(iso).toLocaleDateString(tag, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }),
    /** Venue-local time "HH:MM[:SS]" as a 12-hour clock; the non-breaking space keeps AM/PM on the same line. */
    time: (value: string) => {
      const [h, m] = value.split(':').map(Number) as [number, number];
      return new Date(Date.UTC(2000, 0, 1, h, m)).toLocaleTimeString(ar ? tag : 'en-EG', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).replace(/\s/g, '\u00a0');
    },
    date: (timestamp: string) => new Date(timestamp).toLocaleDateString(tag),
    dateTime: (timestamp: string, timeZone?: string) => new Date(timestamp).toLocaleString(tag, { timeZone }),
    /** Short weekday name; 0 = Sunday, as stored in the database. */
    weekday: (index: number) => new Date(Date.UTC(2023, 0, 1 + index)).toLocaleDateString(tag, { weekday: 'short', timeZone: 'UTC' }),
  };
}
