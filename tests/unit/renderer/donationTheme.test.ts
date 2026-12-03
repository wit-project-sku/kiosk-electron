import { describe, expect, it } from 'vitest';
import {
  NGO_COLORS,
  donationTheme,
} from '../../../src/renderer/src/features/donation/theme/donationTheme';

const vars = (route: string) => donationTheme(route) as Record<string, string>;

describe('기부 화면 색 (진입 = 지점 테마 · 교복 = 초록 · NGO = 하늘색)', () => {
  it('진입 화면만 키오스크 테마', () => {
    const v = vars('/');
    expect(v['--donation-chrome']).toBe('var(--kiosk-primary)');
    expect(v['--donation-accent']).toBe('var(--kiosk-primary)');
  });

  it.each(['/school', '/school-detail', '/school-payment', '/school-wall-detail'])(
    '%s — 교복 기부는 학교 초록(조작부·강조)',
    (route) => {
      expect(vars(route)['--donation-chrome']).toBe('#30B95C');
      expect(vars(route)['--donation-accent']).toBe('#30B95C');
    },
  );

  it.each(['/campaigns', '/campaign', '/amount', '/payment', '/certificate', '/wall'])(
    '%s — NGO 기부는 하늘색(조작부·강조)',
    (route) => {
      expect(vars(route)['--donation-chrome']).toBe(NGO_COLORS.primary);
      expect(vars(route)['--donation-accent']).toBe(NGO_COLORS.primary);
    },
  );

  it.each(['/', '/amount', '/school-payment'])('%s — 배경은 키오스크 배경', (route) => {
    expect(vars(route)['--donation-bg']).toBe('var(--kiosk-bg)');
  });
});
