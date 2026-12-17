import type { CSSProperties } from 'react';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { ShopListOptions } from '@layouts/components/shops/ShopList';

export type OsanListId = Extract<KioskScreenId, 'eat' | 'shop' | 'lodging' | 'help' | 'restroom'>;

interface OsanList extends ShopListOptions {
  /** Header title (Korean id; localized by the header). */
  title: string;
  /** witteria `baseCategoryKr` of its rows. */
  baseCategory: string;
  /** The display keeps the clip the home's tile started: no clip per category. */
  ownClip?: boolean;
}

/** 도와줘 and the home's 화장실 tile: one page, opened on a different tab. 7865:47290 has no 초성. */
const HELP: OsanList = { title: "도와줘 '정이'", baseCategory: '정이 도와줘', initials: false };

export const OSAN_LISTS: Record<OsanListId, OsanList> = {
  eat: { title: "'정이' 뭐먹지", baseCategory: '정이 뭐먹지' },
  shop: { title: "'정이' 뭐사지(식품)", baseCategory: '정이 뭐사지' },
  lodging: { title: "'정이' 뭐사지(물품)", baseCategory: '정이 뭐사지2' },
  help: HELP,
  restroom: { ...HELP, openTab: '화장실', ownClip: true },
};

export const isOsanList = (screen: KioskScreenId): screen is OsanListId => screen in OSAN_LISTS;

/** The card of its lists and its 검색. */
export const OSAN_CARD_VARS = {
  '--card-font': "'Pretendard', var(--kiosk-font, sans-serif)",
  '--card-photo-gap': '4px',
} as CSSProperties;

/**
 * 7838:115928's values. ♿ (7887:49244): OsanKiosk moves the page down by --osan-mode-push, so the
 * foot gives it back and ▲▼ stay where they are.
 */
export const OSAN_LIST_VARS = {
  ...OSAN_CARD_VARS,
  '--list-font': "'Pretendard', var(--kiosk-font, sans-serif)",
  '--list-foot': '4px',
  '--list-max': '2589px',
  '--list-initial': '60px',
  '--list-low-foot': 'calc(130px + var(--osan-mode-push, 0px))',
  '--list-low-gap': '54px',
  '--list-low-rows-gap': '127px',
  '--scroll-shift': 'calc(-1 * var(--osan-mode-push, 0px))',
} as CSSProperties;
