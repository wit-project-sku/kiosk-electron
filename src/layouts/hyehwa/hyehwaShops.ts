import { iconUrl } from '@renderer/assets/icons/insadong';
import type { Lang } from '@renderer/lib/i18n';
import type { DetailItem } from '@renderer/store/detailStore';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { Shop } from '@shared/types/shop';
import { shopDetailItem } from '@layouts/components/shops/spotDetail';

export type HyehwaListId = Extract<KioskScreenId, 'eat' | 'shop' | 'lodging' | 'museum'>;

interface HyehwaList {
  /** witteria `baseCategoryKr` of its rows. */
  baseCategory: string;
  /** Title id (lib/i18n TITLE_KEYS). */
  title: string;
  /** Draw the 초성 row. 숙박 goes without, as 인사동's. */
  initials: boolean;
}

/** The list screens. 극장안내 takes `museum`, the id of 인사동's venue list. */
export const HYEHWA_LISTS: Record<HyehwaListId, HyehwaList> = {
  eat: { baseCategory: '혜화 뭐먹지', title: "'혜화' 뭐먹지", initials: true },
  shop: { baseCategory: '혜화 뭐사지', title: "'혜화' 뭐사지", initials: true },
  lodging: { baseCategory: '혜화 숙박', title: '숙박안내', initials: false },
  museum: { baseCategory: '혜화 극장', title: '극장안내', initials: true },
};

export const isHyehwaList = (screen: KioskScreenId): screen is HyehwaListId =>
  screen in HYEHWA_LISTS;

export const NO_IMAGE = iconUrl('noimage');

/** 상세 for a shop opened from `from`: its list, or the home's 오늘의 상점. */
export function hyehwaShopDetail(shop: Shop, lang: Lang, from: KioskScreenId): DetailItem {
  const list = Object.values(HYEHWA_LISTS).find((l) => l.baseCategory === shop.baseCategoryKr);
  const item = shopDetailItem(shop, lang, from, list?.title ?? '상세', NO_IMAGE);
  // Some rows have no Naver link, and the page promises directions by QR: search the map instead.
  const search = `https://map.naver.com/p/search/${encodeURIComponent(shop.shopNameKr)}`;
  return { ...item, blogReviews: item.blogReviews || search };
}
