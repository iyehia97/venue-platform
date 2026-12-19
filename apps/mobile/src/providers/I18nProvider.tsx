import AsyncStorage from '@react-native-async-storage/async-storage';
import { isRTL, translate, type Locale, type TranslationKey } from '@venue/shared';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nManager } from 'react-native';

const STORAGE_KEY = 'app.locale';

interface I18nValue {
  locale: Locale;
  rtl: boolean;
  t: (key: TranslationKey | string, vars?: Record<string, string | number>) => string;
  /** Returns true when the app must restart to apply the new layout direction. */
  setLocale: (locale: Locale) => Promise<boolean>;
}

const I18nContext = createContext<I18nValue | null>(null);

function deviceLocale(): Locale {
  return getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(deviceLocale());

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored === 'en' || stored === 'ar') setLocaleState(stored);
    });
  }, []);

  const setLocale = useCallback(async (next: Locale) => {
    await AsyncStorage.setItem(STORAGE_KEY, next);
    setLocaleState(next);
    const wantRTL = isRTL(next);
    if (I18nManager.isRTL !== wantRTL) {
      I18nManager.allowRTL(wantRTL);
      I18nManager.forceRTL(wantRTL);
      return true;
    }
    return false;
  }, []);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      rtl: isRTL(locale),
      t: (key, vars) => translate(locale, key, vars),
      setLocale,
    }),
    [locale, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
