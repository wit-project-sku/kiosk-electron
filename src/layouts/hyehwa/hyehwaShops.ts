import { iconUrl } from '@renderer/assets/icons/insadong';
import type { Lang } from '@renderer/lib/i18n';
import { shopSecondCategory } from '@renderer/lib/shops';
import type { DetailItem } from '@renderer/store/detailStore';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { Shop } from '@shared/types/shop';
import { shopDetailItem } from '@layouts/components/shops/spotDetail';

export type HyehwaListId = Extract<
  KioskScreenId,
  'eat' | 'shop' | 'lodging' | 'theater' | 'museum' | 'help' | 'restroom'
>;

interface HyehwaList {
  /** witteria `baseCategoryKr` of its rows. */
  baseCategory: string;
  /** Only this second category of them (Korean, without its number). */
  category?: string;
  /** The tab to put first, where the server's first has too little to show. */
  firstTab?: string;
  /** The tab open on entry, left in its place. */
  openTab?: string;
  /** One of PICK_LISTS: the name of its big tab, a title id too. */
  group?: string;
  /** Title id (lib/i18n TITLE_KEYS). */
  title: string;
  /** Draw the 초성 row. 숙박 goes without, as 인사동's. */
  initials: boolean;
}

/** 꿀Pick: 뭐먹지 and 뭐사지 as one page, a big tab each (2026-12-23). */
const PICK = "'혜화' 꿀Pick";
export const PICK_LISTS = ['eat', 'shop'] as const satisfies readonly HyehwaListId[];

/** The server files theatres, galleries and historic sites together; each has its own screen. */
const VENUES = '혜화 극장';

/** 도와줘 and the home's 화장실 button: one page, opened on a different tab. */
const HELP = {
  baseCategory: '혜화 도와줘',
  // 안내소, the server's first, holds a single row.
  firstTab: '편의점',
  title: "도와줘 '혜화'",
  initials: true,
} as const;

/** The list screens. */
export const HYEHWA_LISTS: Record<HyehwaListId, HyehwaList> = {
  eat: { baseCategory: '혜화 뭐먹지', group: "'혜화' 뭐먹지", title: PICK, initials: true },
  shop: { baseCategory: '혜화 뭐사지', group: "'혜화' 뭐사지", title: PICK, initials: true },
  lodging: {
    baseCategory: '혜화 숙박',
    // 호텔, the server's first, holds a single row.
    firstTab: '한옥숙소',
    title: '숙박안내',
    initials: false,
  },
  theater: { baseCategory: VENUES, category: '연극 극장', title: '극장안내', initials: true },
  museum: { baseCategory: VENUES, category: '전시관/미술관', title: '혜화 미술관', initials: true },
  help: HELP,
  restroom: { ...HELP, openTab: '화장실' },
};

/** 여기는 혜화's 관광명소. */
export const HYEHWA_SIGHTS = {
  baseCategory: VENUES,
  category: '역사유적지',
  title: '여기는 혜화',
} as const;

export const isHyehwaList = (screen: KioskScreenId): screen is HyehwaListId =>
  screen in HYEHWA_LISTS;

export const NO_IMAGE = iconUrl('noimage');

/** Whether a row belongs to a list: its base category and, where the list has one, its second. */
export const isIn = (shop: Shop, list: { baseCategory: string; category?: string }): boolean =>
  shop.baseCategoryKr === list.baseCategory &&
  (!list.category || shopSecondCategory(shop, 'ko') === list.category);

/** 상세 for a shop opened from `from`: its list, or the home's 오늘의 상점. */
export function hyehwaShopDetail(shop: Shop, lang: Lang, from: KioskScreenId): DetailItem {
  const list = [...Object.values(HYEHWA_LISTS), HYEHWA_SIGHTS].find((l) => isIn(shop, l));
  const item = shopDetailItem(shop, lang, from, list?.title ?? '상세', NO_IMAGE);
  // Some rows have no Naver link, and the page promises directions by QR: search the map instead.
  const search = `https://map.naver.com/p/search/${encodeURIComponent(shop.shopNameKr)}`;
  return { ...item, blogReviews: item.blogReviews || search };
}
