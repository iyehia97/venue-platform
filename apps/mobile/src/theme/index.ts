/**
 * Customer app theme (v2 redesign).
 *
 * The customer app uses its own modern palette: warm off-white / near-black
 * neutrals with a single ember accent. It keeps every key of the shared
 * `ColorScheme` so shared helpers keep working, and adds a few app-only keys.
 * The web dashboards still use the shared navy/gold tokens.
 *
 * Contrast (WCAG): white on accent 4.6:1 (light), ink on accent 6.9:1 (dark),
 * muted text on background ≥ 4.9:1 in both schemes.
 */
import type { ColorScheme } from '@venue/shared';

type Base = { [K in keyof ColorScheme]: string };

export interface AppColors extends Base {
  /** Slightly raised surface used for inputs, chips and segmented controls. */
  fill: string;
  /** Pressed/selected state for the accent. */
  accentPressed: string;
  /** Text that sits on top of photos. */
  onImage: string;
  /** Translucent button background used over photos. */
  glass: string;
  /** Tab bar background (drawn over a blur). */
  tabBar: string;
  /** Star rating color. */
  star: string;
}

export const light: AppColors = {
  background: '#FAF8F6',
  surface: '#F2EFEB',
  card: '#FFFFFF',
  fill: '#EFEBE6',
  text: '#141416',
  textMuted: '#6B6B73',
  textInverse: '#FFFFFF',
  primary: '#141416',
  onPrimary: '#FFFFFF',
  accent: '#D63E1F',
  accentPressed: '#B8341A',
  onAccent: '#FFFFFF',
  accentSoft: '#FCE9E3',
  border: '#E7E2DC',
  divider: '#ECE8E3',
  success: '#157A4A',
  successBg: '#E2F5EA',
  warning: '#8F5B00',
  warningBg: '#FFF1D1',
  danger: '#C0261A',
  dangerBg: '#FDE6E3',
  info: '#2456B0',
  infoBg: '#E6EEFC',
  skeleton: '#ECE7E1',
  overlay: 'rgba(12, 12, 14, 0.5)',
  onImage: '#FFFFFF',
  glass: 'rgba(20, 20, 22, 0.38)',
  tabBar: 'rgba(255, 255, 255, 0.86)',
  star: '#F5A524',
};

export const dark: AppColors = {
  background: '#0C0C0E',
  surface: '#141417',
  card: '#1A1A1E',
  fill: '#222227',
  text: '#F5F5F7',
  textMuted: '#9A9AA3',
  textInverse: '#0C0C0E',
  primary: '#F5F5F7',
  onPrimary: '#0C0C0E',
  accent: '#FF6B4A',
  accentPressed: '#FF8466',
  onAccent: '#0C0C0E',
  accentSoft: '#2C1A15',
  border: '#2A2A30',
  divider: '#232328',
  success: '#5BD08F',
  successBg: '#11291D',
  warning: '#F2C14E',
  warningBg: '#2E2511',
  danger: '#FF8A80',
  dangerBg: '#331816',
  info: '#8AB4F8',
  infoBg: '#16233A',
  skeleton: '#1F1F24',
  overlay: 'rgba(0, 0, 0, 0.6)',
  onImage: '#FFFFFF',
  glass: 'rgba(0, 0, 0, 0.42)',
  tabBar: 'rgba(20, 20, 23, 0.82)',
  star: '#F5B83D',
};

export const radius = { xs: 8, sm: 12, md: 16, lg: 20, xl: 28, pill: 999 } as const;

/** Space reserved at the bottom of tab screens for the floating tab bar. */
export const TAB_BAR_SPACE = 110;

/** Photo gradient: transparent → dark at the bottom so white text stays readable. */
export const imageScrim = ['rgba(0,0,0,0)', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.78)'] as const;

export const elevation = {
  card: { shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  floating: { shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 10 },
} as const;
