import 'server-only';
import { isRTL, LOCALES, translate, type Locale } from '@venue/shared';
import { translateDashboard, type DashboardKey } from '@venue/shared/src/i18n/dashboard';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { dashboardFormat } from './format';

export const LOCALE_COOKIE = 'locale';

export const isLocale = (v: unknown): v is Locale => (LOCALES as readonly unknown[]).includes(v);

/** The language picked in the dashboard (cookie), otherwise the browser's first supported language, otherwise English. */
export const getLocale = cache(async (): Promise<Locale> => {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;
  const accepted = ((await headers()).get('accept-language') ?? '').split(',').map((l) => l.trim().slice(0, 2).toLowerCase());
  return accepted.find(isLocale) ?? 'en';
});

/** Everything a server component or action needs to render in the viewer's language. */
export const getI18n = cache(async () => {
  const locale = await getLocale();
  return {
    locale,
    dir: isRTL(locale) ? ('rtl' as const) : ('ltr' as const),
    t: (key: DashboardKey, vars?: Record<string, string | number>) => translateDashboard(locale, key, vars),
    /** Map a server error code (e.g. from the URL) to a readable message; unknown codes get a generic one. */
    errorText: (code?: string | null): string | null => {
      if (!code) return null;
      const key = `errors.${code}`;
      const msg = translate(locale, key);
      return msg === key ? translate(locale, 'errors.generic') : msg;
    },
    ...dashboardFormat(locale),
  };
});

/** Label for a value that comes from the database as free text; falls back to the raw value when we have no translation. */
export function labelOr(locale: Locale, key: string, fallback: string): string {
  const label = translateDashboard(locale, key as DashboardKey);
  return label === key ? fallback : label;
}
