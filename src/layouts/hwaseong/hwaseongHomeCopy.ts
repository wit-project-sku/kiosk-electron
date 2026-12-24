/**
 * 화성휴게소 home's buttons — what each says and where it goes — shared by the home (HwaseongHome)
 * and the side rail's 네비게이션 메뉴 (hwaseongMenu.ts), so the two read the same sheet rows.
 */
import type { KioskScreenId } from '@shared/types/kiosk';
import { buttonText, pick, type Lang } from '@renderer/lib/i18n';
import { sheetText, t, tExact } from '@renderer/lib/loc';
import { withComingSoon } from '@shared/config/donation';

export type Text = Partial<Record<Lang, string>>;

// ── Tiles ──────────────────────────────────────────────────────────────
/** One exported layer inside a 300×300 plate: its key, box and offset (Figma px). */
export interface Art {
  icon: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The common icons (icons/common) bring their own plate, so they fill the tile's. */
export const WHOLE_PLATE = { left: 0, top: 0, width: 300, height: 300 } as const;

export interface Tile {
  screen: KioskScreenId;
  /** Analytics label handed to navigate() — the CMS `button_type` join. */
  label: string;
  /** Korean title as the frame draws it. */
  title: string;
  /** Localization_Hwaseong key for the other languages' title. */
  titleKey: string;
  /** Localization_Hwaseong key for the second line (`MainButton_*_Subtext`). */
  subKey: string;
  /** Fallback second line when the sheet has no value for a language. */
  sub: Text;
  /** Plate fill from the frame. */
  plate: string;
  /** The tile's artwork; `null` = drawn by GoodsArt (a layered icon). */
  art: Art | null;
  /** 준비중 — drawn in full colour, not tappable. */
  pending?: boolean;
  /** Title letter-spacing the frame sets on this one tile (화성휴게소). */
  tracking?: string;
  /** Analytics/CMS slot when tiles share a screen key (the rest_info trio). */
  slot?: number;
}

/**
 * The 12 grid tiles in the frame's reading order (4 columns × 3 rows).
 *
 * Four second lines in the frame are leftovers from the 제주 / 오산 homes it was
 * copied from — 제주 숙소 모음 (뭐사지), 환율 계산기 (문화재), 제주공공플랫폼
 * (K-컬처) and 탐나는전 (지역화폐). Those four are authored here; the other
 * eight are the frame's text.
 *
 * Art boxes are centred in the plate as the frame's auto layout centres them,
 * then shifted by each export's bleed (its SVG is larger than the layer box).
 */
export const TILES: Tile[] = [
  {
    screen: 'food_court',
    label: "'휴' 뭐먹지",
    title: "'휴' 뭐먹지",
    titleKey: 'MainButton_ToEat',
    subKey: 'MainButton_ToEat_Subtext',
    plate: '#fff0cb',
    art: { icon: 'home-tile-eat', left: 57.51, top: 47.85, width: 203.586, height: 203.839 },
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
    label: "'휴' 뭐사지",
    title: '‘휴’ 뭐사지(물품)',
    titleKey: 'MainButton_ToBuy',
    subKey: 'MainButton_ToBuy_SubText',
    plate: '#e5f2fc',
    art: null,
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
    // 전국시장 stays 준비중 (product gate, as before the redesign) — the frame
    // drops the marker, but the screen has not been released.
    screen: 'market',
    label: '전국시장(준비중)',
    title: '전국시장',
    titleKey: 'MainButton_TraditionalMarket',
    subKey: 'MainButton_TraditionalMarket_Subtext',
    plate: '#ffe1fd',
    art: { icon: 'home-tile-market', left: 75, top: 75, width: 150, height: 150 },
    pending: true,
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
    screen: 'taxfree',
    label: 'TAX-FREE',
    title: 'TAX-FREE',
    titleKey: 'MainButton_TaxFree',
    subKey: 'MainButton_TaxFree_Subtext',
    plate: '#efefef',
    art: { icon: 'common-taxfree', ...WHOLE_PLATE },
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
    screen: 'tourism',
    label: '화성휴게소',
    title: '화성휴게소',
    titleKey: 'MainButton_Here',
    subKey: 'MainButton_Here_Subtext',
    plate: '#deffbc',
    tracking: '-0.76px',
    art: { icon: 'home-tile-here', left: 64, top: 64, width: 172, height: 172 },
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
    label: "안녕 '휴'",
    title: '안녕 ’휴’',
    titleKey: 'MainButton_Greeting',
    subKey: 'MainButton_Greeting_Subtext',
    plate: '#ffe1e4',
    art: { icon: 'home-tile-hello', left: 72.656, top: 63.95, width: 154.688, height: 180.099 },
    sub: {
      ko: '‘휴’ 소개',
      en: 'Meet Hyu',
      ja: 'ヒュの紹介',
      zh: '认识Hyu',
      vi: 'Giới thiệu Hyu',
      th: 'แนะนำฮยู',
      ru: 'Знакомьтесь, Хю',
      id: 'Kenalan dengan Hyu',
    },
  },
  {
    screen: 'help',
    label: "도와줘 '휴'",
    title: '도와줘 ‘휴’',
    titleKey: 'MainButton_ToHelp',
    subKey: 'MainButton_ToHelp_Subtext',
    plate: '#ede4ff',
    art: { icon: 'home-tile-help', left: 48, top: 56, width: 204, height: 193 },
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
    screen: 'exchange',
    label: '환율',
    title: '환율',
    titleKey: 'MainButton_Exchange',
    subKey: 'MainButton_Exchange_Subtext',
    plate: '#ffefd9',
    art: { icon: 'common-exchange', ...WHOLE_PLATE },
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
    screen: 'rest_info',
    label: '문화재(준비중)',
    title: '문화재(준비중)',
    titleKey: 'MainButton_Property',
    subKey: 'MainButton_Property_Subtext',
    plate: '#d3b7a5',
    slot: 16,
    art: { icon: 'home-tile-heritage', left: 60, top: 50.93, width: 180, height: 202.137 },
    pending: true,
    sub: {
      ko: '문화유산 안내',
      en: 'Heritage guide',
      ja: '文化遺産のご案内',
      zh: '文化遗产指南',
      vi: 'Di sản văn hóa',
      th: 'มรดกทางวัฒนธรรม',
      ru: 'Культурное наследие',
      id: 'Warisan budaya',
    },
  },
  {
    screen: 'donation',
    label: '기부',
    title: '기부',
    titleKey: 'MainButton_Donation',
    subKey: 'MainButton_Donation_Subtext',
    plate: '#e5f7f4',
    art: { icon: 'home-tile-donation', left: 56, top: 42, width: 178.27, height: 199.327 },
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
    screen: 'rest_info',
    label: 'K-컬처(준비중)',
    title: 'K-컬처(준비중)',
    titleKey: 'MainButton_KCulture',
    subKey: 'MainButton_KCulture_Subtext',
    plate: '#fff5bb',
    slot: 17,
    art: { icon: 'home-tile-kculture', left: 61.5, top: 56.5, width: 177, height: 186.189 },
    pending: true,
    sub: {
      ko: '한류 문화 체험',
      en: 'K-culture experience',
      ja: '韓流カルチャー体験',
      zh: '韩流文化体验',
      vi: 'Trải nghiệm văn hóa Hàn',
      th: 'สัมผัสวัฒนธรรมเกาหลี',
      ru: 'Корейская культура',
      id: 'Pengalaman budaya Korea',
    },
  },
  {
    screen: 'rest_info',
    label: '지역화폐',
    title: '지역화폐',
    titleKey: 'MainButton_MarketPaper',
    subKey: 'MainButton_MarketPaper_Subtext',
    plate: '#f2ede6',
    slot: 18,
    art: { icon: 'home-tile-localpay', left: 43, top: 43, width: 214, height: 214 },
    sub: {
      ko: '행복화성지역화폐',
      en: 'Hwaseong local currency',
      ja: '華城地域通貨',
      zh: '华城地方货币',
      vi: 'Tiền địa phương Hwaseong',
      th: 'เงินท้องถิ่นฮวาซอง',
      ru: 'Местная валюта Хвасона',
      id: 'Mata uang lokal Hwaseong',
    },
  },
];

// ── Feature cards ──────────────────────────────────────────────────────
export interface Card {
  screen: KioskScreenId;
  label: string;
  title: string;
  titleKey: string;
  /** Localization_Hwaseong key for the second line (`MainButton_*_Subtext`). */
  subKey: string;
  /** The frame's subtitles are 오산 leftovers (AI 검색하기 / 굿즈 만들기 /
   *  오산시 행사) — these are authored for the three 화성 destinations. */
  sub: Text;
  variant: 'cardTraffic' | 'cardRest' | 'cardEvents';
}

export const CARDS: Card[] = [
  {
    screen: 'transport',
    label: '전국도로교통상황',
    title: '전국도로교통상황',
    titleKey: 'MainButton_TrafficInfo',
    subKey: 'MainButton_TrafficInfo_Subtext',
    variant: 'cardTraffic',
    sub: {
      ko: '실시간 교통정보',
      en: 'Live traffic',
      ja: 'リアルタイム交通情報',
      zh: '实时交通信息',
      vi: 'Giao thông trực tiếp',
      th: 'สภาพจราจรสด',
      ru: 'Пробки онлайн',
      id: 'Lalu lintas langsung',
    },
  },
  {
    screen: 'convenience',
    label: '전국휴게소',
    title: '전국휴게소',
    titleKey: 'MainButton_Restarea',
    subKey: 'MainButton_Restarea_Subtext',
    variant: 'cardRest',
    sub: {
      ko: '휴게소 정보',
      en: 'Rest area info',
      ja: 'SA情報',
      zh: '休息站信息',
      vi: 'Thông tin trạm dừng',
      th: 'ข้อมูลจุดพักรถ',
      ru: 'Зоны отдыха',
      id: 'Info rest area',
    },
  },
  {
    screen: 'events',
    label: '화성시 이벤트',
    title: '화성시 이벤트',
    titleKey: 'MainButton_Event',
    subKey: 'MainButton_Event_Subtext',
    variant: 'cardEvents',
    sub: {
      ko: '화성시 행사',
      en: 'Hwaseong events',
      ja: '華城市の行事',
      zh: '华城市活动',
      vi: 'Sự kiện Hwaseong',
      th: 'งานเมืองฮวาซอง',
      ru: 'События Хвасона',
      id: 'Acara Kota Hwaseong',
    },
  },
];

/** 스마트관광 caption when the sheet's MainButton_SmartTour is blank (base word;
 *  withComingSoon adds 준비중). */
export const SMART_TOUR: Text = {
  ko: '스마트관광',
  en: 'Smart Tourism',
  ja: 'スマート観光',
  zh: '智慧旅游',
  vi: 'Du lịch thông minh',
  th: 'การท่องเที่ยวอัจฉริยะ',
  ru: 'Умный туризм',
  id: 'Pariwisata Cerdas',
};

// ── Title / sub-caption lookups ────────────────────────────────────────
/** Sheet value (curated buttonText first), '' when the sheet has none. */
function sheet(key: string, lang: Lang): string {
  const v = buttonText(key, lang) ?? t(key, lang);
  return v && v !== key ? v : '';
}

/** Title: the sheet row, else the frame's Korean. Live buttons drop a stale "(준비중)". */
export function hwaseongTitle(item: Tile | Card, lang: Lang): string {
  if (item.screen === 'taxfree') return 'TAX-FREE';
  const gated = 'pending' in item && item.pending;
  const base = sheet(item.titleKey, lang) || item.title;
  return gated ? base : base.replace(/\s*\(준비중\)\s*/g, '').trim();
}

/** Second line: the sheet's *_Subtext row, else the authored copy. */
export function hwaseongSub(item: Tile | Card, lang: Lang): string {
  return sheetText(item.subKey, lang, item.sub);
}

/** Korean writes the 준비중 marker tight, as the frame does (문화재(준비중)). */
export function pendingLabel(base: string, lang: Lang): string {
  return lang === 'ko' ? `${base}(준비중)` : withComingSoon(base, lang);
}

/** A tile drawn but not tappable: 준비중, or 기부 where the donation flow is not live. */
export function isTileInert(tile: Tile, donationPending: boolean): boolean {
  return !!tile.pending || (tile.screen === 'donation' && donationPending);
}

/** A grid tile's title, with the 준비중 marker its gate calls for. */
export function hwaseongTileTitle(tile: Tile, lang: Lang, donationPending: boolean): string {
  const base = hwaseongTitle(tile, lang);
  if (tile.screen === 'donation' && donationPending) return withComingSoon(base, lang);
  // Other languages: a gated tile carries the one short localized marker. The
  // sheet writes some as a phrase — 문화재 is "Культурное наследие (в процессе
  // подготовки)", three lines in the tile — so its own trailing (…) goes first.
  if (tile.pending && lang !== 'ko')
    return pendingLabel(base.replace(/\s*[(（][^)）]*[)）]\s*$/, ''), lang);
  // 전국시장 is gated but its frame title has no marker; add the localized one.
  if (tile.screen === 'market' && tile.pending)
    return pendingLabel(base.replace(/\s*\(준비중\)\s*/g, ''), lang);
  return base;
}

/** 스마트관광 (준비중, inert) — the sheet row, else the authored word with the marker. */
export function smartTourLabel(lang: Lang): string {
  return (
    tExact('MainButton_SmartTour', lang) ||
    (lang === 'ko' ? '스마트관광(준비중)' : pendingLabel(pick(SMART_TOUR, lang), lang))
  );
}
