import { createContext, useContext, useMemo, type CSSProperties } from 'react';
import { useLocation } from 'react-router-dom';
import { useKioskStore } from '@renderer/store/kioskStore';
import { ORGANIZERS, resolveOrganizer, type Organizer } from './organizers';
import { donationTheme, isSchoolFlowRoute } from './donationTheme';
import { useDonationStore } from '../store/donationStore';
import type { DonationCategory } from '../types';

/**
 * Colours for inline styles. Every value is a CSS variable set on `.donation-root`
 * by {@link donationTheme}, so pages keep writing `theme.primary` while the actual
 * colour follows the route (kiosk theme vs. 단체·학교 색, 계획서 D6).
 */
export interface DonationThemeColors {
  /** 키오스크 지점 이름(머리의 위치 표시). */
  name: string;
  /** 강조색 — 키오스크 테마 / 주최 단체 / 학교 초록 (라우트에 따라). */
  primary: string;
  /** 강조색의 옅은 변형. */
  secondary: string;
  /** 조작부(머리·홈/뒤로·키패드·자판·결제 안내) — 항상 키오스크 테마. */
  chrome: string;
  text: { primary: string; secondary: string; onPrimary: string };
  card: { background: string };
}

const THEME_COLORS: Omit<DonationThemeColors, 'name'> = {
  primary: 'var(--donation-accent)',
  secondary: 'var(--donation-accent-soft)',
  chrome: 'var(--donation-chrome)',
  text: { primary: 'var(--kiosk-text)', secondary: '#636E72', onPrimary: '#FFFFFF' },
  card: { background: 'var(--kiosk-surface)' },
};

interface ThemeContextType {
  theme: DonationThemeColors;
  category: DonationCategory;
  /** 선택한 캠페인의 주최단체(로고·이름의 출처). 미선택 시 기본값. */
  organizer: Organizer;
  /** CSS variables for the `.donation-root` element. */
  rootStyle: CSSProperties;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const kioskName = useKioskStore((state) => state.theme.name);
  const category = useDonationStore((state) => state.donationCategory);
  const selectedCampaign = useDonationStore((state) => state.selectedCampaign);
  const { pathname } = useLocation();

  // 학교 흐름은 스토어가 비어 있어도(직접 진입·세션 초기화) 학교 단체로 고정한다.
  const organizer = useMemo(
    () =>
      pathname === '/school' || isSchoolFlowRoute(pathname)
        ? ORGANIZERS.school
        : resolveOrganizer(selectedCampaign, category),
    [selectedCampaign, category, pathname],
  );

  const value = useMemo(
    () => ({
      theme: { ...THEME_COLORS, name: kioskName },
      category,
      organizer,
      rootStyle: donationTheme(organizer, pathname),
    }),
    [kioskName, category, organizer, pathname],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
