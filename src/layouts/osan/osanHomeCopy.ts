/**
 * 오색시장 home's buttons — what each says and where it goes — shared by the home (OsanHome) and the
 * side rail's 네비게이션 메뉴 (osanMenu.ts), so the two read the same sheet rows with the same fallbacks.
 */
import type { KioskScreenId, SupportedLanguage } from '@shared/types/kiosk';
import { pick, type Lang } from '@renderer/lib/i18n';
import { sheetText, t, tExact } from '@renderer/lib/loc';

export type Text = Partial<Record<Lang, string>>;

// ── Tiles ──────────────────────────────────────────────────────────────
export interface Tile {
  screen: KioskScreenId;
  /** Analytics label handed to navigate() — must stay the CMS `button_type` join. */
  label: string;
  /** Korean title as the frame draws it. */
  title: string;
  /** Localization_Osaek key for the other languages' title. */
  titleKey?: string;
  /** Authored title for the other languages when the sheet has no usable row. */
  titleText?: Text;
  /** Second line under the title. */
  sub: Text;
  /** osanIconUrl key, or a `common-*` one — the 300×300 plate exported from the tile's own node. */
  icon: string;
  /** Title letter-spacing the frame sets on this one tile (여기는 오색시장). */
  tracking?: string;
}

/**
 * 물품's fallback title. The sheet now carries its own row (MainButton_ToBuy2,
 * "To buy(goods)"), so this only covers a language whose cell is empty.
 */
/**
 * 지역화폐's title in the other languages. Localization_Osaek has no
 * MainButton_MarketPaper row yet (the tile showed Korean everywhere); this is
 * Localization_Hwaseong's row for the same tile, and gives way to an 오색 row
 * as soon as the sheet adds one.
 */
export const LOCALPAY_TITLE: Text = {
  ko: '지역화폐',
  en: 'Local Currency',
  ja: 'ちいきの おかね',
  zh: '地区货币',
  vi: 'Tiền tệ địa phương',
  th: 'สกุลเงินท้องถิ่น',
  ru: 'Местная валюта',
  id: 'Mata uang lokal',
};

export const LODGING_TITLE: Text = {
  en: 'To buy (Goods)',
  ja: 'お買い物（物品）',
  zh: '我们买什么呢？(物品)',
  vi: 'Mua gì (Hàng hóa)',
  th: 'ซื้ออะไรดี (สินค้า)',
  ru: 'Что купить (Товары)',
  id: 'Mau beli apa (Barang)',
};

/**
 * The 12 grid tiles in the frame's reading order (4 columns × 3 rows).
 *
 * Three second lines in the frame are copy left over from the 제주 home it was
 * built from — 제주 숙소 모음 (뭐사지 물품), 제주공공플랫폼 (교통안내) and 탐나는전
 * (지역화폐). Those three are authored for 오색시장 instead; the other nine are
 * the frame's text.
 */
export const TILES: Tile[] = [
  {
    screen: 'eat',
    label: "'정이' 뭐먹지",
    title: "'정이' 뭐먹지",
    titleKey: 'MainButton_ToEat',
    icon: 'home-tile-eat',
    sub: {
      ko: '맛집 추천',
      en: 'Restaurant picks',
      ja: 'おすすめグルメ',
      zh: '美食推荐',
      vi: 'Gợi ý quán ăn',
      th: 'ร้านอาหารแนะนำ',
      ru: 'Где поесть',
      id: 'Rekomendasi kuliner',
    },
  },
  {
    screen: 'shop',
    label: "'정이' 뭐사지(식품)",
    title: "'정이' 뭐사지(식품)",
    titleKey: 'MainButton_ToBuy',
    icon: 'home-tile-shop',
    sub: {
      ko: '쇼핑 추천',
      en: 'Shopping picks',
      ja: 'おすすめショッピング',
      zh: '购物推荐',
      vi: 'Gợi ý mua sắm',
      th: 'แนะนำช้อปปิ้ง',
      ru: 'Покупки',
      id: 'Rekomendasi belanja',
    },
  },
  {
    screen: 'lodging',
    label: "'정이' 뭐사지(물품)",
    title: '‘정이’ 뭐사지(물품)',
    titleKey: 'MainButton_ToBuy2',
    titleText: LODGING_TITLE,
    icon: 'home-tile-goods',
    sub: {
      ko: '물품 추천',
      en: 'Goods picks',
      ja: 'おすすめ雑貨',
      zh: '商品推荐',
      vi: 'Gợi ý hàng hóa',
      th: 'แนะนำสินค้า',
      ru: 'Товары',
      id: 'Rekomendasi barang',
    },
  },
  {
    screen: 'taxfree',
    label: 'TAX-FREE',
    title: 'TAX-FREE',
    icon: 'common-taxfree',
    sub: {
      ko: '면세혜택',
      en: 'Tax refund',
      ja: '免税特典',
      zh: '免税优惠',
      vi: 'Ưu đãi miễn thuế',
      th: 'สิทธิ์ปลอดภาษี',
      ru: 'Возврат налога',
      id: 'Bebas pajak',
    },
  },
  {
    screen: 'about',
    label: '여기는 오색시장',
    title: '여기는 오색시장',
    titleKey: 'MainButton_Here',
    icon: 'home-tile-about',
    tracking: '-0.76px',
    sub: {
      ko: '관광지 추천',
      en: 'Attractions',
      ja: 'おすすめ観光地',
      zh: '景点推荐',
      vi: 'Điểm tham quan',
      th: 'สถานที่ท่องเที่ยว',
      ru: 'Достопримечательности',
      id: 'Tempat wisata',
    },
  },
  {
    screen: 'hello',
    label: "안녕 '정이'",
    title: '안녕 ’정이’',
    titleKey: 'MainButton_Greeting',
    icon: 'home-tile-hello',
    sub: {
      ko: '‘정이’ 소개',
      en: 'Meet Jeong-i',
      ja: 'ジョンイの紹介',
      zh: '认识Jeong-i',
      vi: 'Giới thiệu Jeong-i',
      th: 'แนะนำจองอี',
      ru: 'Знакомьтесь, Чон-и',
      id: 'Kenalan dengan Jeong-i',
    },
  },
  {
    screen: 'help',
    label: "도와줘 '정이'",
    title: '도와줘 ‘정이’',
    titleKey: 'MainButton_ToHelp',
    icon: 'home-tile-help',
    sub: {
      ko: '편의시설 안내',
      en: 'Amenities',
      ja: '便利施設のご案内',
      zh: '便利设施指南',
      vi: 'Tiện ích',
      th: 'สิ่งอำนวยความสะดวก',
      ru: 'Удобства',
      id: 'Fasilitas',
    },
  },
  {
    screen: 'map',
    label: '오색시장 지도',
    title: '오색시장 지도',
    titleKey: 'MainButton_Map',
    icon: 'common-map',
    sub: {
      ko: '지도',
      en: 'Map',
      ja: '地図',
      zh: '地图',
      vi: 'Bản đồ',
      th: 'แผนที่',
      ru: 'Карта',
      id: 'Peta',
    },
  },
  {
    screen: 'exchange',
    label: '환율',
    title: '환율',
    titleKey: 'MainButton_Exchange',
    icon: 'common-exchange',
    sub: {
      ko: '환율 계산기',
      en: 'Currency calculator',
      ja: '為替計算',
      zh: '汇率计算器',
      vi: 'Tính tỷ giá',
      th: 'คำนวณอัตราแลกเปลี่ยน',
      ru: 'Калькулятор валют',
      id: 'Kalkulator kurs',
    },
  },
  {
    screen: 'donation',
    label: '기부',
    title: '기부',
    titleKey: 'MainButton_Donation',
    icon: 'home-tile-donation',
    sub: {
      ko: '교복 기부',
      en: 'Uniform donation',
      ja: '制服の寄付',
      zh: '校服捐赠',
      vi: 'Quyên góp đồng phục',
      th: 'บริจาคชุดนักเรียน',
      ru: 'Пожертвование формы',
      id: 'Donasi seragam',
    },
  },
  {
    screen: 'transport',
    label: '교통안내',
    title: '교통안내',
    titleKey: 'MainButton_Transport',
    icon: 'common-transport',
    sub: {
      ko: '대중교통 안내',
      en: 'Public transit',
      ja: '公共交通のご案内',
      zh: '公共交通指南',
      vi: 'Giao thông công cộng',
      th: 'ขนส่งสาธารณะ',
      ru: 'Общественный транспорт',
      id: 'Transportasi umum',
    },
  },
  {
    screen: 'museum',
    label: '지역화폐',
    title: '지역화폐',
    titleKey: 'MainButton_MarketPaper',
    titleText: LOCALPAY_TITLE,
    icon: 'home-tile-localpay',
    sub: {
      ko: '오색전·온누리',
      en: 'Osaekjeon · Onnuri',
      ja: 'オセク銭・オンヌリ',
      zh: '五色钱·温努里',
      vi: 'Osaekjeon · Onnuri',
      th: 'โอแซกจอน · ออนนูรี',
      ru: 'Осэкчон · Оннури',
      id: 'Osaekjeon · Onnuri',
    },
  },
];

// ── Feature cards ──────────────────────────────────────────────────────
/**
 * Localization_Osaek's second-line row per home button (`MainButton_*_Subtext`).
 * The sheet drives the line wherever it has a cell for the language; the
 * authored `sub` covers the gaps. 지역화폐 has no row yet.
 */
export const SUB_KEYS: Partial<Record<KioskScreenId, string>> = {
  ai_search: 'MainButton_AI_Subtext',
  market: 'MainButton_WITH_Market_Subtext',
  events: 'MainButton_Event_Subtext',
  eat: 'MainButton_ToEat_Subtext',
  shop: 'MainButton_ToBuy_SubText',
  lodging: 'MainButton_ToBuy2_Subtext',
  taxfree: 'MainButton_TaxFree_Subtext',
  about: 'MainButton_Here_Subtext',
  hello: 'MainButton_Greeting_Subtext',
  help: 'MainButton_ToHelp_Subtext',
  map: 'MainButton_Map_Subtext',
  exchange: 'MainButton_Exchange_Subtext',
  donation: 'MainButton_Donation_Subtext',
  transport: 'MainButton_Transport_Subtext',
};

export interface Card {
  screen: KioskScreenId;
  label: string;
  title: string;
  titleKey: string;
  sub: Text;
  /** osanIconUrl key, or a jejuIconUrl one (뭐하지's robot is the one 제주 · 인사동 show). */
  icon: string;
  /** Key into the per-card position/colour rules in OsanHome.module.css. */
  variant: 'cardAi' | 'cardMarket' | 'cardEvents';
}

export const CARDS: Card[] = [
  {
    screen: 'ai_search',
    label: "'정이' 모하지 (AI검색)",
    title: "'정이' 뭐하지",
    titleKey: 'MainButton_AI',
    icon: 'card-ai',
    variant: 'cardAi',
    sub: {
      ko: 'AI 검색하기',
      en: 'AI search',
      ja: 'AI検索',
      zh: 'AI搜索',
      vi: 'Tìm kiếm AI',
      th: 'ค้นหาด้วย AI',
      ru: 'AI-поиск',
      id: 'Pencarian AI',
    },
  },
  {
    screen: 'market',
    label: '위드마켓',
    title: '위드마켓',
    titleKey: 'MainButton_WITH_Market',
    icon: 'home-card-market',
    variant: 'cardMarket',
    sub: {
      ko: '굿즈 만들기',
      en: 'Make goods',
      ja: 'グッズ作り',
      zh: '制作周边',
      vi: 'Làm quà lưu niệm',
      th: 'ทำของที่ระลึก',
      ru: 'Создать сувенир',
      id: 'Buat merchandise',
    },
  },
  {
    screen: 'events',
    label: '오산시 이벤트',
    title: '오산시 이벤트',
    titleKey: 'MainButton_Event',
    icon: 'home-card-events',
    variant: 'cardEvents',
    sub: {
      ko: '오산시 행사',
      en: 'Osan events',
      ja: '烏山市の行事',
      zh: '乌山市活动',
      vi: 'Sự kiện Osan',
      th: 'งานเมืองโอซาน',
      ru: 'События Осана',
      id: 'Acara Kota Osan',
    },
  },
];

// ── Bottom row ─────────────────────────────────────────────────────────
/** Promo (K-DRAMA slot) caption — base word only; `withComingSoon` adds 준비중. */
export const PROMO_LABEL: Text = {
  ko: '프로모션',
  en: 'PROMOTION',
  ja: 'PROMOTION',
  zh: '促销活动',
  vi: 'CHƯƠNG TRÌNH KHUYẾN MÃI',
  th: 'โปรโมชั่น',
  ru: 'АКЦИЯ',
  id: 'PROMOSI',
};

/** The sheet's value for `key`, or `fallback` when the row is missing or blank. */
function sheetOr(key: string | undefined, lang: Lang, fallback: string): string {
  if (!key) return fallback;
  const value = t(key, lang);
  return value && value !== key ? value : fallback;
}

/**
 * A button's title: the sheet's own cell first (Korean included); the frame's title / authored copy
 * covers a cell that is empty.
 */
export function osanTitle(item: Tile | Card, lang: SupportedLanguage): string {
  const own = item.titleKey ? tExact(item.titleKey, lang) : '';
  if (own) return own;
  if (lang === 'ko') return item.title;
  const authored = 'titleText' in item && item.titleText ? pick(item.titleText, lang) : item.title;
  return sheetOr(item.titleKey, lang, authored);
}

/** A button's second line: the sheet's `MainButton_*_Subtext` row, the authored `sub` as the fallback. */
export function osanSub(item: Tile | Card, lang: SupportedLanguage): string {
  const key = SUB_KEYS[item.screen];
  return key ? sheetText(key, lang, item.sub) : pick(item.sub, lang);
}
