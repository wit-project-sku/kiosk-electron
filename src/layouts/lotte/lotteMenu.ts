/**
 * 롯데's 네비게이션 메뉴 rows (공통_네비게이션 메뉴_open 10128:25480, 2026-12-16): the 13 the
 * Description card lists, in its order — HOME · '롯데' 뭐하지 · 위드마켓 · 롯데 이벤트 · 롯데시네마 ·
 * 영화 나눔 · '롯데' 뭐먹지 · '롯데' 뭐사지 · 안녕 '로시' · 오늘의 사연 · AR착장 · Fill me · 화장실.
 *
 * Names and 부제 come from the same sheet rows as the home cards (lotteHomeCopy.ts), so a sheet
 * edit changes both. HOME, AR착장, Fill me and the 화장실 부제 have no home-card row: their copy is
 * authored here under NavMenu_* keys, which the sheet can fill in later.
 */
import { useMemo } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { KioskScreenId } from '@shared/types/kiosk';
import { useLanguageStore } from '@renderer/store/languageStore';
import type { NavMenuItem } from '@layouts/components/navMenu/NavMenu';
import { COPY, SHEET_KEYS, openLotteRestroom, type Copy } from './lotteHomeCopy';
import { lotteSite } from './lotteSample';
import { lt } from './lotteText';

/** The panel's red in the 롯데 frames (#BE382E), a shade under the rail's #DA291C. */
export const LOTTE_MENU_RED = '#BE382E';

/** The home-card screens, in the menu's order. */
const CARD_SCREENS: readonly KioskScreenId[] = [
  'ai_search',
  'market',
  'events',
  'cinema',
  'movie_share',
  'eat',
  'shop',
  'hello',
  'stories',
];

/** Copy for the rows with no home-card row: [sheet key, title, 부제]. */
const OWN: Record<'home' | 'ar' | 'fillme' | 'restroom', { key: string; title: Copy; sub: Copy }> = {
  home: {
    key: 'NavMenu_Home',
    title: { ko: 'HOME', en: 'HOME', ja: 'HOME', zh: 'HOME' },
    sub: { ko: '메인', en: 'Main', ja: 'メイン', zh: '首页' },
  },
  ar: {
    key: 'NavMenu_AR',
    title: { ko: 'AR착장', en: 'AR Try-on', ja: 'AR試着', zh: 'AR试穿' },
    sub: { ko: '가상 옷 입기', en: 'Virtual outfits', ja: 'バーチャル試着', zh: '虚拟换装' },
  },
  fillme: {
    key: 'NavMenu_FillMe',
    title: { ko: 'Fill me', en: 'Fill me', ja: 'Fill me', zh: 'Fill me' },
    sub: { ko: '손톱으로 건강체크', en: 'Nail health check', ja: '爪で健康チェック', zh: '指甲健康检查' },
  },
  restroom: {
    key: 'NavMenu_Restroom',
    title: { ko: '화장실', en: 'Restroom', ja: 'トイレ', zh: '洗手间' },
    sub: { ko: '위치 안내', en: 'Find one', ja: '場所案内', zh: '位置指南' },
  },
};

export function useLotteMenuItems(controller: KioskController): NavMenuItem[] {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const { kioskId } = controller;

  return useMemo(() => {
    const go = (screen: KioskScreenId, label: string) => (): void => controller.navigate(screen, label);
    const own = (id: keyof typeof OWN, titleKey: string, onSelect: () => void): NavMenuItem => ({
      id,
      title: lt(titleKey, lang, OWN[id].title, kioskId),
      subtitle: lt(`${OWN[id].key}_Subtext`, lang, OWN[id].sub, kioskId),
      onSelect,
    });
    const card = (screen: KioskScreenId): NavMenuItem => {
      const [titleKey, subKey] = SHEET_KEYS[screen]!;
      const copy = COPY[screen]!;
      const title = screen === 'hello' ? { ...copy.title, ko: lotteSite(kioskId).helloTitle } : copy.title;
      return {
        id: screen,
        title: lt(titleKey, lang, title, kioskId),
        subtitle: lt(subKey, lang, copy.sub, kioskId),
        onSelect: go(screen, copy.title.ko),
      };
    };
    return [
      own('home', OWN.home.key, go('home', '홈')),
      ...CARD_SCREENS.map(card),
      own('ar', OWN.ar.key, () => controller.startPhoto()),
      own('fillme', OWN.fillme.key, go('fillme', '필미')),
      own('restroom', 'MainButton_WC', () => openLotteRestroom(controller)),
    ];
  }, [controller, kioskId, lang]);
}
