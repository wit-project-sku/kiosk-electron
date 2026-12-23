/**
 * 롯데's 네비게이션 메뉴 rows (공통_네비게이션 메뉴_open 10128:25480, 2026-12-16): the 13 the
 * Description card lists, in its order — HOME · '롯데' 뭐하지 · 위드마켓 · 롯데 이벤트 · 롯데시네마 ·
 * 영화 나눔 · '롯데' 뭐먹지 · '롯데' 뭐사지 · 안녕 '로시' · 오늘의 사연 · AR착장 · Fill me · 화장실.
 * Fill me reads 스마트 헬스케어, the home button's name and sheet row (2026-12-21).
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

/** The panel's red: 공통/네비게이션 메뉴 (10128:21420)'s own fill, which 롯데's frame keeps (공통적용
 *  10518:97613, 2026-12-23) — darker than the rail's #DA291C. The other sites paint it their colour. */
export const LOTTE_MENU_RED = '#922C25';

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
/** Every menu language — these rows have no sheet row yet, so a missing one would show the Korean. */
type MenuCopy = Copy & { vi: string; th: string; ru: string; id: string };
const OWN: Record<'home' | 'ar' | 'fillme' | 'restroom', { key: string; title: MenuCopy; sub: MenuCopy }> = {
  home: {
    key: 'NavMenu_Home',
    title: { ko: 'HOME', en: 'HOME', ja: 'HOME', zh: 'HOME', vi: 'HOME', th: 'HOME', ru: 'HOME', id: 'HOME' },
    sub: { ko: '메인', en: 'Main', ja: 'メイン', zh: '首页', vi: 'Trang chính', th: 'หน้าหลัก', ru: 'Главная', id: 'Utama' },
  },
  ar: {
    key: 'NavMenu_AR',
    title: { ko: 'AR착장', en: 'AR Try-on', ja: 'AR試着', zh: 'AR试穿', vi: 'Thử đồ AR', th: 'ลองชุด AR', ru: 'AR-примерка', id: 'Coba AR' },
    sub: {
      ko: '가상 옷 입기',
      en: 'Virtual outfits',
      ja: 'バーチャル試着',
      zh: '虚拟换装',
      vi: 'Thử đồ ảo',
      th: 'ลองชุดเสมือน',
      ru: 'Виртуальная примерка',
      id: 'Pakaian virtual',
    },
  },
  fillme: {
    key: 'NavMenu_FillMe',
    title: {
      ko: '스마트 헬스케어',
      en: 'Smart Healthcare',
      ja: 'スマートヘルスケア',
      zh: '智能健康',
      vi: 'Sức khỏe thông minh',
      th: 'สมาร์ทเฮลธ์แคร์',
      ru: 'Умное здоровье',
      id: 'Kesehatan Pintar',
    },
    sub: {
      ko: '손톱으로 건강체크',
      en: 'Nail health check',
      ja: '爪で健康チェック',
      zh: '指甲健康检查',
      vi: 'Khám móng',
      th: 'ตรวจสุขภาพจากเล็บ',
      ru: 'Здоровье по ногтям',
      id: 'Cek kesehatan kuku',
    },
  },
  restroom: {
    key: 'NavMenu_Restroom',
    title: { ko: '화장실', en: 'Restroom', ja: 'トイレ', zh: '洗手间', vi: 'Nhà vệ sinh', th: 'ห้องน้ำ', ru: 'Туалет', id: 'Toilet' },
    sub: { ko: '위치 안내', en: 'Find one', ja: '場所案内', zh: '位置指南', vi: 'Tìm vị trí', th: 'ดูตำแหน่ง', ru: 'Где найти', id: 'Cari lokasi' },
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
      own('fillme', 'MainButton_SmartHealthCare', go('fillme', '필미')),
      own('restroom', 'MainButton_WC', () => openLotteRestroom(controller)),
    ];
  }, [controller, kioskId, lang]);
}
