import { ar } from './ar';
import { en, type Dictionary } from './en';

export type Locale = 'en' | 'ar';
export const LOCALES: readonly Locale[] = ['en', 'ar'];
export const dictionaries: Record<Locale, Dictionary> = { en, ar };
export type { Dictionary };

export function isRTL(locale: Locale): boolean {
  return locale === 'ar';
}

type Join<K, P> = K extends string ? (P extends string ? `${K}.${P}` : never) : never;
type Paths<T> = { [K in keyof T]: T[K] extends string ? K : Join<K, Paths<T[K]>> }[keyof T];
export type TranslationKey = Paths<Dictionary>;

/** Look up a dotted key and interpolate {{vars}}. Falls back to English, then to the key. */
export function translate(locale: Locale, key: TranslationKey | string, vars?: Record<string, string | number>): string {
  const lookup = (dict: unknown): string | undefined => {
    let node: unknown = dict;
    for (const part of key.split('.')) {
      if (node && typeof node === 'object' && part in node) node = (node as Record<string, unknown>)[part];
      else return undefined;
    }
    return typeof node === 'string' ? node : undefined;
  };
  const raw = lookup(dictionaries[locale]) ?? lookup(dictionaries.en) ?? key;
  if (!vars) return raw;
  return raw.replace(/\{\{(\w+)\}\}/g, (_, name: string) => (name in vars ? String(vars[name]) : `{{${name}}}`));
}

/** Pick the localized column of a bilingual DB row, e.g. name_en / name_ar. */
export function localized<T extends Record<string, unknown>>(row: T, field: string, locale: Locale): string {
  const value = row[`${field}_${locale}`] ?? row[`${field}_en`];
  return typeof value === 'string' ? value : '';
}
