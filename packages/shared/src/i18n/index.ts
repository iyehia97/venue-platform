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
export type Paths<T> = { [K in keyof T]: T[K] extends string ? K : Join<K, Paths<T[K]>> }[keyof T];
export type TranslationKey = Paths<Dictionary>;

/**
 * Build a lookup over a pair of dictionaries: resolves a dotted key and interpolates {{vars}}.
 * Falls back to English, then to the key.
 */
export function createTranslator<Key extends string>(dicts: Record<Locale, unknown>) {
  return (locale: Locale, key: Key, vars?: Record<string, string | number>): string => {
    const lookup = (dict: unknown): string | undefined => {
      let node: unknown = dict;
      for (const part of key.split('.')) {
        if (node && typeof node === 'object' && part in node) node = (node as Record<string, unknown>)[part];
        else return undefined;
      }
      return typeof node === 'string' ? node : undefined;
    };
    const raw = lookup(dicts[locale]) ?? lookup(dicts.en) ?? key;
    if (!vars) return raw;
    return raw.replace(/\{\{(\w+)\}\}/g, (_, name: string) => (name in vars ? String(vars[name]) : `{{${name}}}`));
  };
}

export const translate = createTranslator<TranslationKey | (string & {})>(dictionaries);

/** Pick the localized column of a bilingual DB row, e.g. name_en / name_ar. */
export function localized<T extends Record<string, unknown>>(row: T, field: string, locale: Locale): string {
  const value = row[`${field}_${locale}`] ?? row[`${field}_en`];
  return typeof value === 'string' ? value : '';
}

/**
 * Pick the Arabic version of a merchant-entered field (`name` → `name_ar`) when the
 * UI is Arabic and it is filled in; otherwise the original value.
 */
export function localizedText(row: object, field: string, locale: Locale): string {
  const r = row as Record<string, unknown>;
  const ar = locale === 'ar' ? r[`${field}_ar`] : null;
  if (typeof ar === 'string' && ar.trim()) return ar;
  const value = r[field];
  return typeof value === 'string' ? value : '';
}

/** Same as localizedText for string-array fields such as `cuisines`. */
export function localizedList(row: object, field: string, locale: Locale): string[] {
  const r = row as Record<string, unknown>;
  const ar = locale === 'ar' ? r[`${field}_ar`] : null;
  if (Array.isArray(ar) && ar.length) return ar as string[];
  const value = r[field];
  return Array.isArray(value) ? (value as string[]) : [];
}
