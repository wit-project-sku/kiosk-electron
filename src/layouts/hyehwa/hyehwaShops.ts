import { iconUrl } from '@renderer/assets/icons/insadong';
import type { Lang } from '@renderer/lib/i18n';
import type { DetailItem } from '@renderer/store/detailStore';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { Shop } from '@shared/types/shop';
import { shopDetailItem } from '@layouts/components/shops/spotDetail';

export type HyehwaListId = Extract<KioskScreenId, 'eat' | 'shop'>;

/** The list screens: their rows' witteria `baseCategoryKr`, and the title id (lib/i18n TITLE_KEYS). */
export const HYEHWA_LISTS: Record<HyehwaListId, { baseCategory: string; title: string }> = {
  eat: { baseCategory: '혜화 뭐먹지', title: "'혜화' 뭐먹지" },
  shop: { baseCategory: '혜화 뭐사지', title: "'혜화' 뭐사지" },
};

export const NO_IMAGE = iconUrl('noimage');

/** 상세 for a shop opened from `from`: its list, or the home's 오늘의 상점. */
export function hyehwaShopDetail(shop: Shop, lang: Lang, from: KioskScreenId): DetailItem {
  const list =
    shop.baseCategoryKr === HYEHWA_LISTS.shop.baseCategory ? HYEHWA_LISTS.shop : HYEHWA_LISTS.eat;
  const item = shopDetailItem(shop, lang, from, list.title, NO_IMAGE);
  // Some rows have no Naver link, and the page promises directions by QR: search the map instead.
  const search = `https://map.naver.com/p/search/${encodeURIComponent(shop.shopNameKr)}`;
  return { ...item, blogReviews: item.blogReviews || search };
}
