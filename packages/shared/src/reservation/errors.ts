import { translate, type Locale } from '../i18n';
import { en } from '../i18n/en';

export type AppErrorCode = keyof typeof en.errors;

const KNOWN = new Set(Object.keys(en.errors));

/**
 * Normalize an error thrown by Supabase (PostgREST / RPC) or the network into a
 * stable application error code.
 */
export function toAppErrorCode(error: unknown): AppErrorCode {
  if (!error) return 'generic';
  const e = error as { message?: string; code?: string; name?: string };
  if (e.message && KNOWN.has(e.message)) return e.message as AppErrorCode;
  if (e.code === '42501') return 'forbidden';
  if (e.name === 'TypeError' && /fetch|network/i.test(e.message ?? '')) return 'network';
  if (/network request failed|failed to fetch/i.test(e.message ?? '')) return 'network';
  return 'generic';
}

export function errorMessage(error: unknown, locale: Locale): string {
  return translate(locale, `errors.${toAppErrorCode(error)}`);
}
