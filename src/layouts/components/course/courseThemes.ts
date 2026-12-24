import type { Lang } from '@renderer/lib/i18n';
import { courseText, sheetLines, type L8 } from './courseCopy';

export type ThemeKey = 'nature' | 'food' | 'shop' | 'family';

/**
 * The four 추천코스 cards (7519:75003 … 75038), in frame order.
 *
 * Every inner offset is hand-placed in Figma, so each card carries its own —
 * there is no shared inner grid to derive them from.
 *
 * NOTE: these cards have NO chevron. Figma's generated code lists an arrow node
 * on each (7519:75012 / 75017 / 75028 / 75040), but they render empty — only the
 * 커스텀 코스 card (7519:74999) actually draws one.
 */
export interface ThemeCard {
  /**
   * Course key handed to the result page — `nature` / `food` / `shop` /
   * `family`, the same vocabulary 제주 uses. NOT a letter: `courseLetter` maps
   * these to the A/B/C the API accepts, and 쇼핑·로컬 has no letter of its own
   * (see COURSE_LETTERS in lib/jejuCourse).
   */
  key: ThemeKey;
  icon: string;
  /**
   * Its row number in `Recommended_Course_{n}_title` / `_subtitle`, numbered in
   * the frame's reading order — the same numbering Localization_Jeju uses for
   * the identical four cards.
   */
  no: number;
  sub: L8;
  /** Title per language; `\n` is the break the frame draws. */
  title: L8;
  /** left / top of the card inside the 1678 block. */
  x: number;
  y: number;
  art: { x: number; y: number; w: number; h: number };
  text: { x: number; y: number; w: number };
}

export const THEME_CARDS: ThemeCard[] = [
  {
    key: 'nature', icon: 'course-nature', no: 1,
    sub: {
      ko: '유산을 따라 걷는', en: 'Walking the heritage trail', ja: '遺産をたどって歩く',
      zh: '沿着遗产漫步', vi: 'Dạo bước theo dấu di sản', th: 'เดินตามรอยมรดก',
      ru: 'Прогулка по наследию', id: 'Menyusuri jejak warisan',
    },
    title: {
      ko: '유산\n탐방 코스', en: 'Heritage\nCourse', ja: '遺産\n探訪コース',
      zh: '遗产\n探访路线', vi: 'Tuyến khám phá\ndi sản', th: 'เส้นทาง\nสำรวจมรดก',
      ru: 'Маршрут\nнаследия', id: 'Rute jelajah\nwarisan',
    },
    x: 0, y: 1052,
    art: { x: 43.33, y: 137.49, w: 279.28, h: 207.129 },
    text: { x: 367.12, y: 116, w: 396.24 },
  },
  {
    key: 'food', icon: 'course-food', no: 2,
    sub: {
      ko: '미식과 감성을 즐기는', en: 'Good food, good mood', ja: 'グルメと感性を楽しむ',
      zh: '享受美食与氛围', vi: 'Thưởng thức ẩm thực & cảm xúc', th: 'อร่อยและได้ฟีล',
      ru: 'Еда и настроение', id: 'Menikmati kuliner & suasana',
    },
    title: {
      ko: '맛집·감성\n코스', en: 'Gourmet &\nVibe Course', ja: 'グルメ・感性\nコース',
      zh: '美食·感性\n路线', vi: 'Tuyến ẩm thực\n& cảm xúc', th: 'เส้นทางของอร่อย\nและบรรยากาศ',
      ru: 'Еда и\nатмосфера', id: 'Rute kuliner\n& suasana',
    },
    x: 898, y: 1052,
    art: { x: 23.07, y: 170.54, w: 333.946, h: 150.719 },
    text: { x: 416, y: 126, w: 343.2 },
  },
  {
    key: 'shop', icon: 'course-shopping', no: 3,
    sub: {
      ko: '지역의 매력을 발견하는', en: 'Discover local charm', ja: '街の魅力を見つける',
      zh: '发现在地魅力', vi: 'Khám phá nét duyên địa phương', th: 'ค้นพบเสน่ห์ท้องถิ่น',
      ru: 'Открыть местный колорит', id: 'Menemukan pesona lokal',
    },
    title: {
      ko: '쇼핑·로컬\n체험 코스', en: 'Shopping &\nLocal Course', ja: 'ショッピング・\nローカル体験コース',
      zh: '购物·当地\n体验路线', vi: 'Tuyến mua sắm\n& trải nghiệm địa phương', th: 'เส้นทางช้อปปิ้ง\nและท้องถิ่น',
      ru: 'Шопинг и\nместный колорит', id: 'Rute belanja &\npengalaman lokal',
    },
    x: 0, y: 1596,
    art: { x: 87.47, y: 114, w: 276.807, h: 277 },
    text: { x: 393.09, y: 116, w: 386.913 },
  },
  {
    key: 'family', icon: 'course-family', no: 4,
    sub: {
      ko: '아이와 함께 즐기는', en: 'Fun with the kids', ja: '子どもと一緒に楽しむ',
      zh: '和孩子一起享受', vi: 'Vui cùng trẻ nhỏ', th: 'สนุกกับเด็ก ๆ',
      ru: 'Вместе с детьми', id: 'Seru bersama anak',
    },
    title: {
      ko: '가족·체험\n코스', en: 'Family &\nActivity Course', ja: '家族・体験\nコース',
      zh: '家庭·体验\n路线', vi: 'Tuyến gia đình\n& trải nghiệm', th: 'เส้นทางครอบครัว\nและกิจกรรม',
      ru: 'Семья и\nвпечатления', id: 'Rute keluarga\n& aktivitas',
    },
    x: 898, y: 1596,
    art: { x: 26, y: 106, w: 333, h: 270 },
    text: { x: 396, y: 121, w: 331 },
  },
];

/**
 * A 추천코스's title. The sheet carries no line breaks: where it says the same words as the frame,
 * the frame's own break is kept; other wording wraps by itself.
 */
export const themeTitle = (card: ThemeCard, lang: Lang): string => {
  const sheet = sheetLines(courseText(`Recommended_Course_${card.no}_title`, lang, card.title));
  const drawn = card.title[lang] ?? '';
  const words = (text: string): string => text.replace(/\s+/g, '');
  return words(drawn) === words(sheet) ? drawn : sheet;
};
