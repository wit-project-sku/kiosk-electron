import { describe, expect, it } from 'vitest';
import { donationTheme } from '../../../src/renderer/src/features/donation/theme/donationTheme';
import { ORGANIZER_COLORS as ORGANIZERS } from '../../../src/renderer/src/features/donation/theme/organizerColors';

const vars = (organizer: Parameters<typeof donationTheme>[0], route: string) =>
  donationTheme(organizer, route) as Record<string, string>;

describe('기부 화면 색 (계획서 D6)', () => {
  it.each(['/', '/campaigns', '/school', '/wall'])(
    '%s — 여러 단체가 섞인 화면은 키오스크 테마',
    (route) => {
      expect(vars(ORGANIZERS.savethechildren, route)['--donation-accent']).toBe(
        'var(--kiosk-primary)',
      );
    },
  );

  it('NGO 흐름은 주최 단체 색 — /amount + 세이브더칠드런', () => {
    expect(vars(ORGANIZERS.savethechildren, '/amount')['--donation-accent']).toBe('#DA291C');
  });

  it('NGO 흐름에서 단체를 모르면 키오스크 테마', () => {
    expect(vars(null, '/payment')['--donation-accent']).toBe('var(--kiosk-primary)');
  });

  it('학교 흐름은 단체와 상관없이 학교 초록', () => {
    expect(vars(ORGANIZERS.unicef, '/school-payment')['--donation-accent']).toBe('#30B95C');
    expect(vars(null, '/school-payment')['--donation-accent']).toBe('#30B95C');
  });

  it.each(['/', '/amount', '/school-payment', '/wall', '/certificate'])(
    '%s — 배경은 키오스크 배경, 조작부는 키오스크 테마',
    (route) => {
      const v = vars(ORGANIZERS.goodneighbors, route);
      expect(v['--donation-bg']).toBe('var(--kiosk-bg)');
      expect(v['--donation-chrome']).toBe('var(--kiosk-primary)');
    },
  );
});
