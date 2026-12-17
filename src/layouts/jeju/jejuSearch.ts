import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import type { SearchSite } from '@layouts/components/search/ShopSearch';
import { JejuPageFrame } from './JejuPageFrame';

/** 제주's 검색 (Figma 6050:140667) — see ShopSearch. */
export const JEJU_SEARCH: SearchSite = {
  Frame: JejuPageFrame,
  icons: { search: jejuIconUrl('ico-search'), scroll: jejuIconUrl('scroll-arrow') },
  placeholder: {
    ko: '제주에 대해 검색해보세요!',
    en: 'Search about Jeju!',
    ja: '済州について検索してみてください！',
    zh: '搜索关于济州的信息！',
    vi: 'Tìm kiếm về Jeju!',
    th: 'ค้นหาเกี่ยวกับเชจู!',
    ru: 'Поиск о Чеджу!',
    id: 'Cari tentang Jeju!',
  },
  shopLink: (shop) => shop.naverLink ?? '',
};
