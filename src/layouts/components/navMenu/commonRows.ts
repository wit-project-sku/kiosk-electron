/**
 * Copy the 네비게이션 메뉴 rows share across sites (Figma nav 10518:94898): HOME / 메인 heads every
 * site's list, and 화장실's description reads 위치 설명. Each site's Localization tab carries them as
 * NavMenu_* rows (2026-12-23); the copy here is the fallback until a sync brings them in. A site's
 * own rows read the same sheet rows as its home buttons.
 */
import type { SupportedLanguage } from '@shared/types/kiosk';
import { sheetText } from '@renderer/lib/loc';
import type { NavMenuItem } from './NavMenu';

type Copy = Partial<Record<SupportedLanguage, string>>;

const HOME_SUB: Copy = {
  ko: '메인',
  en: 'Main',
  ja: 'メイン',
  zh: '首页',
  vi: 'Trang chính',
  th: 'หน้าหลัก',
  ru: 'Главная',
  id: 'Utama',
};

const RESTROOM_SUB: Copy = {
  ko: '위치 설명',
  en: 'Find one',
  ja: '場所案内',
  zh: '位置指南',
  vi: 'Tìm vị trí',
  th: 'ดูตำแหน่ง',
  ru: 'Где найти',
  id: 'Cari lokasi',
};

/** The first row on every site: HOME, drawn in Latin capitals in every language. */
export function homeMenuItem(lang: SupportedLanguage, onSelect: () => void): NavMenuItem {
  return {
    id: 'home',
    title: sheetText('NavMenu_Home', lang, { ko: 'HOME' }),
    subtitle: sheetText('NavMenu_Home_Subtext', lang, HOME_SUB),
    onSelect,
  };
}

/** 화장실's description line. */
export function restroomSub(lang: SupportedLanguage): string {
  return sheetText('NavMenu_Restroom_Subtext', lang, RESTROOM_SUB);
}

/** A menu-only line: the site's sheet row `key`, else the authored copy (Korean when it has none). */
export function sheetCopy(key: string, copy: Copy, lang: SupportedLanguage): string {
  return sheetText(key, lang, copy);
}
