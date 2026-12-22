import { describe, expect, it } from 'vitest';
import {
  NGO_COLORS,
  donationTheme,
} from '../../../src/renderer/src/features/donation/theme/donationTheme';
import { ORGANIZER_COLORS as ORG } from '../../../src/renderer/src/features/donation/theme/organizerColors';

const vars = (organizer: Parameters<typeof donationTheme>[0], route: string) =>
  donationTheme(organizer, route) as Record<string, string>;

describe('기부 화면 색 (진입 = 지점 테마 · 교복 = 초록 · NGO = 단체 색)', () => {
  it('진입 화면만 키오스크 테마', () => {
    const v = vars(ORG.savethechildren, '/');
    expect(v['--donation-chrome']).toBe('var(--kiosk-primary)');
    expect(v['--donation-accent']).toBe('var(--kiosk-primary)');
  });

  it.each(['/school', '/school-detail', '/school-payment', '/school-wall-detail'])(
    '%s — 교복 기부는 단체와 상관없이 학교 초록(조작부·강조)',
    (route) => {
      expect(vars(ORG.unicef, route)['--donation-chrome']).toBe('#30B95C');
      expect(vars(null, route)['--donation-accent']).toBe('#30B95C');
    },
  );

  it.each(['/campaign', '/amount', '/payment', '/certificate'])(
    '%s — 캠페인을 고른 뒤 NGO 화면은 주최 단체 색(조작부·강조)',
    (route) => {
      expect(vars(ORG.savethechildren, route)['--donation-chrome']).toBe('#DA291C');
      expect(vars(ORG.goodneighbors, route)['--donation-accent']).toBe('#89A330');
    },
  );

  it('단체를 모르면 NGO 하늘색', () => {
    expect(vars(null, '/amount')['--donation-accent']).toBe(NGO_COLORS.primary);
    expect(NGO_COLORS.primary).toBe('#009FE3');
  });

  it.each(['/campaigns', '/wall'])('%s — 단체가 섞인 화면은 NGO 하늘색', (route) => {
    expect(vars(ORG.savethechildren, route)['--donation-chrome']).toBe(NGO_COLORS.primary);
  });

  it.each(['/', '/amount', '/school-payment'])('%s — 배경은 키오스크 배경', (route) => {
    expect(vars(null, route)['--donation-bg']).toBe('var(--kiosk-bg)');
  });
});
