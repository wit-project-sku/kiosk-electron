/**
 * 인사동's 네비게이션 메뉴 rows (Figma nav 10518:94898 · 인사): HOME, then the home's buttons in its
 * own order — the three quick cards, the twelve grid tiles, K-DRAMA and 화장실. Each row reads the
 * same sheet rows as its home button (insadongHomeCopy.ts) and behaves as it does: 인사랑, K-DRAMA and
 * a soft-launching 기부 are drawn but inert, and slot 10 is 지도 or 기부 as the home has it.
 */
import { useMemo } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useHasDonationTile } from '@renderer/lib/buttonLayout';
import { DONATION_COMING_SOON, withComingSoon } from '@shared/config/donation';
import { t } from '@renderer/lib/loc';
import type { NavMenuItem } from '@layouts/components/navMenu/NavMenu';
import { homeMenuItem, restroomSub, sheetCopy } from '@layouts/components/navMenu/commonRows';
import {
  DONATION_TILE,
  GRID_TILES,
  KDRAMA_COMING_SOON,
  MAP_TILE,
  QUICK_SECOND,
  SLOT_10,
  insadongLabel,
  insadongSub,
  stripParenthetical,
} from './insadongHomeCopy';

/** K-DRAMA's description (Figma: 드라마) — no sheet row. */
const KDRAMA_SUB = {
  ko: '드라마',
  en: 'Drama',
  ja: 'ドラマ',
  zh: '韩剧',
  vi: 'Phim Hàn',
  th: 'ซีรีส์เกาหลี',
  ru: 'Дорамы',
  id: 'Drama Korea',
};

export function useInsadongMenuItems(controller: KioskController): NavMenuItem[] {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const { navigate, kioskId } = controller;
  const hasDonation = useHasDonationTile(kioskId);

  return useMemo(() => {
    const label = (screen: string, fallback: string): string =>
      insadongLabel(screen, fallback, lang);
    const sub = (screen: string, fallback: string): string => insadongSub(screen, fallback, lang);
    const tiles = [...GRID_TILES];
    tiles.splice(SLOT_10, 0, hasDonation ? DONATION_TILE : MAP_TILE);
    const second = QUICK_SECOND.insarang!;
    /* The bottom-left button's name is the sheet's MainButton_Promotion, as on the home. */
    const promo = t('MainButton_Promotion', lang);

    return [
      homeMenuItem(lang, () => navigate('home', '홈')),
      {
        id: 'ai_search',
        title: stripParenthetical(label('ai_search', "'인사' 뭐하지")),
        subtitle: sub('ai_search', 'AI 검색하기'),
        onSelect: () => navigate('ai_search', "'인사' 뭐하지"),
      },
      {
        id: 'insarang',
        title: label('insarang', second.label),
        subtitle: sub('insarang', second.sub),
        onSelect: () => undefined,
        disabled: true,
      },
      {
        id: 'events',
        title: stripParenthetical(label('events', '인사동 이벤트')),
        subtitle: sub('events', '인사동 행사'),
        onSelect: () => navigate('events', '인사동 이벤트'),
      },
      ...tiles.map((tile): NavMenuItem => {
        const disabled = tile.screen === 'donation' && DONATION_COMING_SOON;
        const base = label(tile.screen, tile.label);
        return {
          id: tile.screen,
          title: disabled ? withComingSoon(base, lang) : base,
          subtitle: sub(tile.screen, tile.sub),
          onSelect: () => navigate(tile.screen, tile.label),
          disabled,
        };
      }),
      {
        id: 'kdrama',
        title: promo === 'MainButton_Promotion' ? 'K-DRAMA' : promo,
        subtitle: sheetCopy('NavMenu_KDrama_Subtext', KDRAMA_SUB, lang),
        onSelect: () => navigate('kdrama', 'K-DRAMA'),
        disabled: KDRAMA_COMING_SOON,
      },
      {
        id: 'restroom',
        title: t('MainButton_WC', lang),
        subtitle: restroomSub(lang),
        onSelect: () => navigate('restroom', '화장실'),
      },
    ];
  }, [hasDonation, lang, navigate]);
}
