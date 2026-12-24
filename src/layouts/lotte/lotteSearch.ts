import type { CSSProperties } from 'react';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { tExact } from '@renderer/lib/loc';
import type { SearchSite } from '@layouts/components/search/ShopSearch';
import { LottePageFrame } from './LottePageFrame';
import { lotteShopLink } from './lotteDetailItem';
import { LOTTE_SEARCH_HINT } from './lotteHomeCopy';
import { lt } from './lotteText';

/** 롯데's 검색 — see ShopSearch. */
export const LOTTE_SEARCH: SearchSite = {
  Frame: LottePageFrame,
  icons: { search: lotteIconUrl('ico-search') },
  placeholder: LOTTE_SEARCH_HINT,
  placeholderText: (lang) => lt('Main_Search', lang, LOTTE_SEARCH_HINT),
  // The keyboard types only Korean and Latin (see searchShops).
  matchEnglish: true,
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
