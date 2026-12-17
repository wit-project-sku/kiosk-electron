import type { CSSProperties } from 'react';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { tExact } from '@renderer/lib/loc';
import type { SearchSite } from '@layouts/components/search/ShopSearch';
import { LottePageFrame } from './LottePageFrame';
import { lotteShopLink } from './lotteDetailItem';

/** 롯데's 검색 — see ShopSearch. */
export const LOTTE_SEARCH: SearchSite = {
  Frame: LottePageFrame,
  icons: { search: lotteIconUrl('ico-search'), scroll: lotteIconUrl('scroll-arrow') },
  placeholder: {
    ko: '롯데에 대해 검색해보세요!',
    en: 'Search about LOTTE!',
    ja: 'ロッテについて検索してみてください！',
    zh: '搜索关于乐天的信息！',
    vi: 'Tìm kiếm về LOTTE!',
    th: 'ค้นหาเกี่ยวกับล็อตเต้!',
    ru: 'Поиск о LOTTE!',
    id: 'Cari tentang LOTTE!',
  },
  shopLink: lotteShopLink,
  // The sheet's line, without its leading '* '.
  noResult: (lang) => tExact('Search_NoContent', lang).replace(/^\s*\*\s*/, ''),
  speakNoResult: true,
  vars: {
    // No native bar: LotteScrollbar draws the Figma one over the right gutter.
    '--search-gutter': '170px',
    '--search-text': '#2A2320',
    // The matched letters are brand red alone, as on 인사동 · 오산 · 화성.
    '--search-mark': 'none',
  } as CSSProperties,
};
