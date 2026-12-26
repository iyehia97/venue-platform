import { describe, expect, it } from 'vitest';
import { ar } from './ar';
import { dashboardDictionaries, translateDashboard } from './dashboard';
import { en } from './en';
import { isRTL, localized, translate } from './index';

const keys = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [prefix + k] : keys(v as object, `${prefix}${k}.`)));

describe('i18n', () => {
  it('Arabic has every English key and no empty strings', () => {
    expect(keys(ar).sort()).toEqual(keys(en).sort());
    for (const k of keys(ar)) expect(translate('ar', k).length).toBeGreaterThan(0);
  });
  it('interpolates variables', () => {
    expect(translate('en', 'common.guests', { count: 4 })).toBe('4 guests');
    expect(translate('ar', 'common.guests', { count: 4 })).toBe('4 أفراد');
  });
  it('falls back to the key', () => {
    expect(translate('en', 'does.not.exist')).toBe('does.not.exist');
  });
  it('rtl and localized columns', () => {
    expect(isRTL('ar')).toBe(true);
    expect(localized({ name_en: 'Cafes', name_ar: 'كافيهات' }, 'name', 'ar')).toBe('كافيهات');
  });
  it('dashboard Arabic has every English key, no empty strings and the same variables', () => {
    const { en: dEn, ar: dAr } = dashboardDictionaries;
    expect(keys(dAr).sort()).toEqual(keys(dEn).sort());
    const vars = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
    for (const k of keys(dAr) as Parameters<typeof translateDashboard>[1][]) {
      expect(translateDashboard('ar', k).trim(), k).not.toBe('');
      expect(vars(translateDashboard('ar', k)), k).toEqual(vars(translateDashboard('en', k)));
    }
  });
});
