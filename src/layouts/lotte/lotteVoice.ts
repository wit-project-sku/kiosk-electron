/**
 * 롯데 voice guidance (음성 안내) — what differs from 제주. The engine is 제주's
 * (layouts/jeju/voice: speechSynthesis, the three layers, keys 1 2 3 7 8 9, idle
 * reset); LotteKiosk mounts it, and lines.ts reads this file on the LOTTE layout.
 *
 * Lines come from the 롯데 sheet's own Text-to-speech_Script tab: bundled as
 * VOICE_LOTTE (npm run sync:sheet -- --only=lotte) and re-read on every launch
 * and at 00:00, like 제주's. Shared keys (global.*, focus.*, state.*, shoot.*,
 * num.*) have the same names in both sheets.
 */
import type { KioskScreenId } from '@shared/types/kiosk';
import type { LangText } from '@renderer/data/types';

/** The route's default intro. A screen with tabs or steps declares its own (useVoiceIntro). */
export const LOTTE_SCREEN_INTROS: Partial<Record<KioskScreenId, string>> = {
  home: 'lotte.home',
  language: 'lotte.language',
  search: 'lotte.search',
  cinema: 'lotte.cinema.schedule',
  ai_search: 'lotte.course.input',
  movie_share: 'lotte.film',
  eat: 'lotte.food.list',
  shop: 'lotte.shop.list',
  detail: 'lotte.spot.detail',
  about: 'lotte.about.list',
  hello: 'lotte.hello',
  restroom: 'lotte.restroom',
  building: 'lotte.building.hotspot',
  events: 'lotte.event.list',
  stories: 'lotte.story.list',
  market: 'lotte.witstore',
  fillme: 'lotte.fillme.start',
};

/**
 * 제주 keys used by the flows both layouts share (PhotoWorkflow, JejuHanbokSelect,
 * the photo voice in useJejuVoice) → the 롯데 sheet's line for the same moment.
 * 한복 배경 테마 has no 롯데 row: the 의상 선택 line covers it.
 */
export const LOTTE_KEY_ALIASES: Readonly<Record<string, string>> = {
  'hanbok.select': 'lotte.photo.select',
  'hanbok.background': 'lotte.photo.select',
  'hanbok.info': 'lotte.photo.hanbok',
  'hanbok.privacy': 'lotte.photo.privacy',
  'hanbok.capture': 'lotte.photo.capture',
  'hanbok.waiting': 'lotte.photo.waiting',
  'hanbok.result': 'lotte.photo.result',
  'hanbok.result@W008': 'lotte.photo.result',
};

/**
 * The site a test rig previewing 롯데 hears when its kiosk id has no site row. A 롯데 site of its
 * own never hears it — 롯데월드몰's lines name 롯데월드몰 (see lines.ts).
 */
export const LOTTE_FALLBACK_SITE = 'W012';

/**
 * Site lines the sheet has no row for yet — heard only while the synced and bundled scripts lack
 * the same key. 롯데시네마 홍대입구 (W015) joined after the sheet's per-site rows (`@W011`~`@W013`).
 */
export const LOTTE_SITE_LINES: Readonly<Record<string, LangText>> = {
  'lotte.home@W015': {
    ko: '롯데시네마 홍대입구 안내입니다. 맛집과 쇼핑, 영화 상영 시간을 찾고 한복 사진도 찍어 보세요.',
    en: 'LOTTE CINEMA Hongdae guide. Find food, shopping and movie times, and take hanbok photos.',
    ja: 'ロッテシネマ 弘大入口のご案内です。グルメ・ショッピング・映画の上映時間を探し、韓服写真も撮れます。',
    zh: '乐天影城弘大入口店指南。可查找美食、购物和电影场次，还能拍韩服照片。',
    vi: 'Hướng dẫn LOTTE CINEMA Hongdae. Tìm quán ăn, mua sắm, giờ chiếu phim và chụp ảnh hanbok.',
    th: 'ข้อมูลล็อตเต้ซีเนม่า ฮงแด ค้นหาร้านอาหาร ช้อปปิ้ง รอบฉายภาพยนตร์ และถ่ายภาพฮันบก',
    ru: 'Гид по кинотеатру LOTTE CINEMA Хондэ. Еда, покупки, сеансы в кино и фото в ханбоке.',
    id: 'Panduan LOTTE CINEMA Hongdae. Cari kuliner, belanja, jadwal film, dan foto hanbok.',
  },
};
