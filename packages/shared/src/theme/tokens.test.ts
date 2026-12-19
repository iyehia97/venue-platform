import { describe, expect, it } from 'vitest';
import { contrastRatio, darkColors, lightColors } from './tokens';

describe('color contrast (WCAG AA 4.5:1 for text)', () => {
  const pairs: [string, string, string][] = [
    ['light text on background', lightColors.text, lightColors.background],
    ['light muted text', lightColors.textMuted, lightColors.background],
    ['light onPrimary', lightColors.onPrimary, lightColors.primary],
    ['light onAccent', lightColors.onAccent, lightColors.accent],
    ['light danger', lightColors.danger, lightColors.dangerBg],
    ['light warning', lightColors.warning, lightColors.warningBg],
    ['light success', lightColors.success, lightColors.successBg],
    ['dark text', darkColors.text, darkColors.background],
    ['dark muted', darkColors.textMuted, darkColors.background],
    ['dark onPrimary', darkColors.onPrimary, darkColors.primary],
  ];
  it.each(pairs)('%s', (_, fg, bg) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
