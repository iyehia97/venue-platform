import type { WorkingHours } from '../types/database';

export type OpenStatus =
  | { open: true; closesAt: string }
  | { open: false; opensAt: string | null; opensToday: boolean };

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number) as [number, number];
  return h * 60 + m;
};

/** Current day of week (0 = Sunday) and minutes since midnight in a venue's timezone. */
export function nowInTimezone(timeZone: string, now: Date = new Date()): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

/**
 * Whether a venue is open right now, from its weekly hours in its own timezone.
 * A range whose closing time is at or before its opening time runs past midnight.
 */
export function openStatus(hours: WorkingHours[], timeZone: string, now: Date = new Date()): OpenStatus | null {
  if (!hours.length) return null;
  const { day, minutes } = nowInTimezone(timeZone, now);
  const yesterday = (day + 6) % 7;
  for (const h of hours) {
    const o = toMin(h.opens_at);
    const c = toMin(h.closes_at);
    const overnight = c <= o;
    if (h.day_of_week === day && minutes >= o && (overnight || minutes < c)) return { open: true, closesAt: h.closes_at };
    if (overnight && h.day_of_week === yesterday && minutes < c) return { open: true, closesAt: h.closes_at };
  }
  const laterToday = hours
    .filter((h) => h.day_of_week === day && toMin(h.opens_at) > minutes)
    .sort((a, b) => toMin(a.opens_at) - toMin(b.opens_at))[0];
  if (laterToday) return { open: false, opensAt: laterToday.opens_at, opensToday: true };
  return { open: false, opensAt: null, opensToday: false };
}
