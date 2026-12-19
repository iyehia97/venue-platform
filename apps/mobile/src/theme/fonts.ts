/**
 * App fonts. Latin UI uses Plus Jakarta Sans; Arabic UI uses IBM Plex Sans Arabic
 * (which also contains Latin glyphs, so mixed venue names render well).
 *
 * Custom fonts on Android ignore `fontWeight`, so each weight is registered as
 * its own family and `fontFamilyFor()` picks the right one.
 */
import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import type { Locale } from '@venue/shared';

export type Weight = '400' | '500' | '600' | '700' | '800';

export const fontAssets = {
  'Jakarta-400': PlusJakartaSans_400Regular,
  'Jakarta-500': PlusJakartaSans_500Medium,
  'Jakarta-600': PlusJakartaSans_600SemiBold,
  'Jakarta-700': PlusJakartaSans_700Bold,
  'Jakarta-800': PlusJakartaSans_800ExtraBold,
  'PlexArabic-400': IBMPlexSansArabic_400Regular,
  'PlexArabic-500': IBMPlexSansArabic_500Medium,
  'PlexArabic-600': IBMPlexSansArabic_600SemiBold,
  'PlexArabic-700': IBMPlexSansArabic_700Bold,
};

export function useAppFonts(): boolean {
  const [loaded, error] = useFonts(fontAssets);
  // If fonts fail to load we still render with system fonts rather than block the app.
  return loaded || Boolean(error);
}

export function normalizeWeight(weight: unknown): Weight {
  if (weight === 'bold') return '700';
  if (weight === 'normal' || weight == null) return '400';
  const n = Number(weight);
  if (n >= 800) return '800';
  if (n >= 700) return '700';
  if (n >= 600) return '600';
  if (n >= 500) return '500';
  return '400';
}

export function fontFamilyFor(locale: Locale, weight: Weight): string {
  if (locale === 'ar') return `PlexArabic-${weight === '800' ? '700' : weight}`;
  return `Jakarta-${weight}`;
}
