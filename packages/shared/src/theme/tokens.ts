/**
 * Design tokens shared by the mobile app and web dashboards.
 * Brand direction: deep navy + gold, premium and calm. Contrast pairs below
 * meet WCAG AA for body text (verified in theme/tokens.test.ts).
 */
export const palette = {
  navy900: '#0F1A2E',
  navy800: '#1A2A47', // Primary Navy
  navy700: '#24375C',
  navy600: '#33497A',
  navy100: '#E6EAF2',
  gold600: '#B8962E',
  gold500: '#D4AF37', // Primary Gold
  gold200: '#F5E1A4', // Light Gold
  gold50: '#FBF5E3',
  black: '#000000',
  gray900: '#2E2E2E', // Dark Gray
  gray700: '#4A4A4A',
  gray500: '#6E6E73',
  gray300: '#C7C7CC',
  gray200: '#E5E5EA',
  gray100: '#F2F2F5',
  white: '#FFFFFF',
  success: '#17663F',
  successBg: '#E3F4EA',
  warning: '#8A5A00',
  warningBg: '#FFF4D6',
  danger: '#B42318',
  dangerBg: '#FDE7E5',
  info: '#2457A6',
  infoBg: '#E5EEFB',
} as const;

export const lightColors = {
  background: palette.white,
  surface: palette.gray100,
  card: palette.white,
  text: palette.gray900,
  textMuted: palette.gray500,
  textInverse: palette.white,
  primary: palette.navy800,
  onPrimary: palette.white,
  accent: palette.gold500,
  onAccent: palette.navy900,
  accentSoft: palette.gold50,
  border: palette.gray200,
  divider: palette.gray200,
  success: palette.success,
  successBg: palette.successBg,
  warning: palette.warning,
  warningBg: palette.warningBg,
  danger: palette.danger,
  dangerBg: palette.dangerBg,
  info: palette.info,
  infoBg: palette.infoBg,
  skeleton: palette.gray200,
  overlay: 'rgba(15, 26, 46, 0.55)',
} as const;

export const darkColors: { [K in keyof typeof lightColors]: string } = {
  background: palette.navy900,
  surface: '#16233B',
  card: palette.navy800,
  text: '#F4F4F6',
  textMuted: '#A9B1C3',
  textInverse: palette.navy900,
  primary: palette.gold500,
  onPrimary: palette.navy900,
  accent: palette.gold500,
  onAccent: palette.navy900,
  accentSoft: '#2A2A1F',
  border: '#2B3A58',
  divider: '#2B3A58',
  success: '#5BC48D',
  successBg: '#16352A',
  warning: '#E8B949',
  warningBg: '#3A3018',
  danger: '#F2867D',
  dangerBg: '#3D1F1F',
  info: '#8AB4F8',
  infoBg: '#1B2A44',
  skeleton: '#24375C',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

export type ColorScheme = typeof lightColors;

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radii = { sm: 6, md: 10, lg: 16, xl: 24, pill: 999 } as const;

export const typography = {
  // Display uses a serif for a premium feel; body uses the system sans.
  families: {
    display: 'PlayfairDisplay',
    body: 'System',
    arabic: 'System',
  },
  sizes: { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28, display: 34 },
  lineHeights: { tight: 1.2, normal: 1.45, relaxed: 1.6 },
  weights: { regular: '400', medium: '500', semibold: '600', bold: '700' },
} as const;

export const shadows = {
  card: { shadowColor: '#0F1A2E', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  floating: { shadowColor: '#0F1A2E', shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
} as const;

/** Status badge colors (never show pending as confirmed). */
export const statusTone = {
  pending: 'warning',
  approved: 'success',
  checked_in: 'success',
  completed: 'info',
  rejected: 'danger',
  cancelled: 'neutral',
  no_show: 'danger',
  expired: 'neutral',
} as const;

/** WCAG relative-luminance contrast ratio between two hex colors. */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = hex.replace('#', '');
    const [r, g, bl] = [0, 2, 4].map((i) => {
      const c = parseInt(n.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
