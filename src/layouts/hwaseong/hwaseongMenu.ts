/**
 * 화성휴게소's 네비게이션 메뉴 rows (Figma nav 10518:94898 · 화성): HOME, then the home's buttons in
 * its own order — the three feature cards, the twelve grid tiles, 스마트관광 and 화장실 (사진촬영 is
 * left out, as in Figma). Each row reads the same sheet rows as its home button (hwaseongHomeCopy.ts)
 * and behaves as it does: 전국시장 · 문화재 · K-컬처 · 스마트관광 are drawn but inert with the home's
 * 준비중 title, and 기부 is inert wherever the home gates it.
 */
import { useMemo } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useHasDonationTile } from '@renderer/lib/buttonLayout';
import { DONATION_COMING_SOON } from '@shared/config/donation';
import { t } from '@renderer/lib/loc';
import type { NavMenuItem } from '@layouts/components/navMenu/NavMenu';
import { homeMenuItem, restroomSub, sheetCopy } from '@layouts/components/navMenu/commonRows';
import {
  CARDS,
  TILES,
  hwaseongSub,
  hwaseongTileTitle,
  hwaseongTitle,
  isTileInert,
  smartTourLabel,
} from './hwaseongHomeCopy';

/** 스마트관광's description (Figma: 관광지 추천) — the home draws it without one, so no sheet row. */
const SMART_TOUR_SUB = {
  ko: '관광지 추천',
  en: 'Attractions',
  ja: 'おすすめ観光地',
  zh: '景点推荐',
  vi: 'Điểm tham quan',
  th: 'สถานที่ท่องเที่ยว',
  ru: 'Достопримечательности',
  id: 'Tempat wisata',
};

export function useHwaseongMenuItems(controller: KioskController): NavMenuItem[] {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const { navigate, kioskId } = controller;
  const hasDonation = useHasDonationTile(kioskId);

  return useMemo(() => {
    const donationPending = DONATION_COMING_SOON || !hasDonation;

    return [
      homeMenuItem(lang, () => navigate('home', '홈')),
      ...CARDS.map(
        (card): NavMenuItem => ({
          id: card.screen,
          title: hwaseongTitle(card, lang),
          subtitle: hwaseongSub(card, lang),
          onSelect: () => navigate(card.screen, card.label),
        }),
      ),
      ...TILES.map((tile): NavMenuItem => {
        const disabled = isTileInert(tile, donationPending);
        return {
          // The rest_info trio (문화재 · K-컬처 · 지역화폐) share a screen; their slot tells them apart.
          id: tile.slot ? `${tile.screen}-${tile.slot}` : tile.screen,
          title: hwaseongTileTitle(tile, lang, donationPending),
          subtitle: hwaseongSub(tile, lang),
          onSelect: () => navigate(tile.screen, tile.label),
          disabled,
        };
      }),
      {
        id: 'smart_tour',
        title: smartTourLabel(lang),
        subtitle: sheetCopy('NavMenu_SmartTour_Subtext', SMART_TOUR_SUB, lang),
        onSelect: () => undefined,
        disabled: true,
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
