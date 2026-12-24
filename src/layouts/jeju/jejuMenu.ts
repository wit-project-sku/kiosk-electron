/**
 * 제주's 네비게이션 메뉴 rows (Figma nav 10518:94898 · 제주공항 / 제주여객터미널): HOME, then the home's
 * buttons in its own order — the three cards (AI · 탐나오 · 이벤트), the grid (뭐먹지 · 뭐사지 · 숙박 ·
 * 제주큐랑 / 여기는 제주도 · 안녕 · 공항|여객터미널 안내 / 환율 · 지역화폐 · 렌트카|운항정보),
 * 스마트 헬스케어 and 화장실. W008 and W009 differ only where their homes do (jejuTilesFor). Each row
 * reads the same sheet rows as its home button (jejuHomeCopy.ts) and goes where it goes.
 *
 * 오늘의 날씨 is left out (user, 2026-12-23): it opens the home's own 날씨 overlay rather than a
 * screen, so the menu has nowhere to take it. W011 (세계자연유산본부) builds no list: its
 * rail keeps the HOME-only menu.
 */
import { useMemo } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useLanguageStore } from '@renderer/store/languageStore';
import { t } from '@renderer/lib/loc';
import { getKioskLayout } from '@shared/config/kioskLocations';
import { DONATION_COMING_SOON } from '@shared/config/donation';
import type { NavMenuItem } from '@layouts/components/navMenu/NavMenu';
import { homeMenuItem, restroomSub, sheetCopy } from '@layouts/components/navMenu/commonRows';
import {
  jejuCardLabel,
  jejuCardsFor,
  jejuFillmeLabel,
  jejuSub,
  jejuTileLabel,
  jejuTileSub,
  jejuTilesFor,
} from './jejuHomeCopy';

/** 스마트 헬스케어's description (Figma: 손톱으로 건강체크) — the home has no sub line for it. */
const FILLME_SUB = {
  ko: '손톱으로 건강체크',
  en: 'Nail health check',
  ja: '爪で健康チェック',
  zh: '指甲健康检查',
  vi: 'Khám móng',
  th: 'ตรวจสุขภาพจากเล็บ',
  ru: 'Здоровье по ногтям',
  id: 'Cek kesehatan kuku',
};

export function useJejuMenuItems(controller: KioskController): NavMenuItem[] | undefined {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const { navigate, kioskId } = controller;

  return useMemo(() => {
    if (getKioskLayout(kioskId) === 'JEJU_HERITAGE') return undefined;
    const tiles = jejuTilesFor(kioskId);

    return [
      homeMenuItem(lang, () => navigate('home', '홈')),
      ...jejuCardsFor(tiles).map(
        (card): NavMenuItem => ({
          id: card.screen,
          title: jejuCardLabel(card, lang),
          subtitle: jejuSub(card.screen, card.sub, lang),
          onSelect: () => navigate(card.screen, card.label),
        }),
      ),
      ...tiles
        .filter((tile) => !tile.liveWeather)
        .map((tile): NavMenuItem => {
          const disabled =
            !!tile.comingSoon || (tile.screen === 'donation' && DONATION_COMING_SOON);
          return {
            id: tile.screen,
            title: jejuTileLabel(tile, lang),
            subtitle: tile.comingSoon ? undefined : jejuTileSub(tile, lang),
            onSelect: disabled ? () => undefined : () => navigate(tile.screen, tile.label),
            disabled,
          };
        }),
      {
        id: 'fillme',
        title: jejuFillmeLabel(lang),
        subtitle: sheetCopy('NavMenu_FillMe_Subtext', FILLME_SUB, lang),
        onSelect: () => navigate('fillme', '필미'),
      },
      {
        id: 'restroom',
        title: t('MainButton_WC', lang),
        subtitle: restroomSub(lang),
        onSelect: () => navigate('restroom', '화장실'),
      },
    ];
  }, [kioskId, lang, navigate]);
}
