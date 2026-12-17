import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { KioskTheme } from '@shared/types/kiosk';

const theme = JSON.parse(
  readFileSync(resolve(process.cwd(), 'themes/hyehwa.json'), 'utf-8'),
) as KioskTheme;

const MIN_TEXT_CONTRAST = 3; // WCAG AA, large text — everything drawn in these colours is 60px or more

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('혜화 theme', () => {
  it('uses the chosen main, light and page colours', () => {
    expect(theme.colors.primary.toUpperCase()).toBe('#00584E');
    expect(theme.colors.secondary.toUpperCase()).toBe('#DBFFEB');
    expect(theme.colors.background.toUpperCase()).toBe('#F0FFF7');
  });

  it('keeps text readable: white on the main colour, the main colour on the page', () => {
    const { primary, primaryHover, accent, background } = theme.colors;
    expect(contrast('#FFFFFF', primary)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(contrast('#FFFFFF', primaryHover)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    expect(contrast(accent, background)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });
});
