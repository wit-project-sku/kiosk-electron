import { catLabel, facilityLabel } from '@renderer/lib/i18n';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { ShopListOptions } from '@layouts/components/shops/ShopList';

export type InsadongListId = Extract<
  KioskScreenId,
  'eat' | 'shop' | 'lodging' | 'museum' | 'help' | 'restroom'
>;

interface InsadongList extends ShopListOptions {
  /** Header title (Korean id; localized by the header). */
  title: string;
  /** witteria `baseCategoryKr` of its rows. */
  baseCategory: string;
  /** Analytics label of its 상세, where it is not "{title} 상세". */
  detailLabel?: string;
  /** The screen whose customer-display clip it plays, where it is not its own. */
  clip?: KioskScreenId;
}

/** 도와줘 and the home's 화장실 button (7567:63279): one page, opened on a different tab. */
const HELP: InsadongList = {
  title: "도와줘 '인사'",
  baseCategory: '인사 도와줘',
  detailLabel: '도와줘 인사 상세',
  clip: 'help',
  // 7567:63383 draws all ten, 흡연장소 too, which has no rows yet.
  fixedTabs: [
    ...['안내소', '편의점', '병원', '약국', '은행', '환전소', '종교', '화장실'].map((id) => ({
      id,
      label: facilityLabel.bind(null, id),
    })),
    { id: '흡연', label: (lang) => (lang === 'ko' ? '흡연장소' : facilityLabel('흡연실', lang)) },
    { id: '기타', label: (lang) => facilityLabel('기타', lang) },
  ],
  shuffle: false,
  largeInitials: true,
};

export const INSADONG_LISTS: Record<InsadongListId, InsadongList> = {
  eat: { title: "'인사' 뭐먹지", baseCategory: '인사 뭐먹지' },
  shop: { title: "'인사' 뭐사지", baseCategory: '인사 뭐사지' },
  lodging: { title: '숙박안내', baseCategory: '인사동 숙박', initials: false },
  museum: {
    // The header resolves it to MainButton_ToGallery ("인사동 미술관").
    title: '인사 미술관',
    baseCategory: '인사동 미술관',
    // 7550:5786 — 기타 has no rows yet.
    fixedTabs: ['고미술', '화랑', '표구', '전시관', '역사유적지', '기타'].map((id) => ({
      id,
      label: (lang) => catLabel(id, lang),
    })),
    shuffle: false,
    largeInitials: true,
  },
  help: HELP,
  restroom: { ...HELP, openTab: '화장실' },
};

export const isInsadongList = (screen: KioskScreenId): screen is InsadongListId =>
  screen in INSADONG_LISTS;
