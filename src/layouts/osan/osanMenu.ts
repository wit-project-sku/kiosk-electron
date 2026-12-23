/**
 * 오색시장's 네비게이션 메뉴 rows (Figma nav 10518:94898 · 오산): HOME, then the home's buttons in its
 * own order — the three feature cards, the twelve grid tiles, the K-DRAMA (프로모션) slot and 화장실.
 * 사진촬영 is not a menu row. Each row reads the same sheet rows as its home button (osanHomeCopy.ts)
 * and behaves as it does: 프로모션 and a 준비중 기부 are drawn but inert.
 */
import { useMemo } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useHasDonationTile } from '@renderer/lib/buttonLayout';
import { pick } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { DONATION_COMING_SOON, withComingSoon } from '@shared/config/donation';
import type { NavMenuItem } from '@layouts/components/navMenu/NavMenu';
import { homeMenuItem, restroomSub, sheetCopy } from '@layouts/components/navMenu/commonRows';
import { CARDS, PROMO_LABEL, TILES, osanSub, osanTitle } from './osanHomeCopy';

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

export function useOsanMenuItems(controller: KioskController): NavMenuItem[] {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const { navigate, kioskId } = controller;
  const hasDonation = useHasDonationTile(kioskId);

  return useMemo(() => {
    /* Same gate as the home's 기부 tile: inert unless the donation app runs here and is live. */
    const donationPending = DONATION_COMING_SOON || !hasDonation;

    return [
      homeMenuItem(lang, () => navigate('home', '홈')),
      ...CARDS.map(
        (card): NavMenuItem => ({
          id: card.screen,
          title: osanTitle(card, lang),
          subtitle: osanSub(card, lang),
          onSelect: () => navigate(card.screen, card.label),
        }),
      ),
      ...TILES.map((tile): NavMenuItem => {
        const disabled = tile.screen === 'donation' && donationPending;
        const base = osanTitle(tile, lang);
        return {
          id: tile.screen,
          title: disabled ? withComingSoon(base, lang) : base,
          subtitle: osanSub(tile, lang),
          onSelect: () => navigate(tile.screen, tile.label),
          disabled,
        };
      }),
      {
        /* The home's 프로모션 (K-DRAMA slot) is gated 준비중: same label, same inert tap. */
        id: 'kdrama',
        title: withComingSoon(pick(PROMO_LABEL, lang), lang),
        subtitle: sheetCopy('NavMenu_KDrama_Subtext', KDRAMA_SUB, lang),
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
