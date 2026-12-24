/**
 * 인사동 home's buttons — what each says and where it goes — shared by the home (InsadongHomeRenewal)
 * and the side rail's 네비게이션 메뉴 (insadongMenu.ts), so the two read the same sheet rows.
 */
import type { KioskScreenId, SupportedLanguage } from '@shared/types/kiosk';
import { tExact } from '@renderer/lib/loc';

export interface HomeTile {
  screen: KioskScreenId;
  /** Korean label as authored in Figma — the fallback when the sheet has no row. */
  label: string;
  /** Korean sub-caption as authored in Figma — same fallback role. */
  sub: string;
  icon: string;
}

/**
 * The twelve grid tiles in Figma reading order. Slot 10 is filled at render time
 * with 지도 or 기부 — see {@link DONATION_TILE} / {@link MAP_TILE}.
 *
 * Icons are the `renewal-*` set, NOT the bare names. The renewal repaints every
 * squircle in a lighter pastel and re-exports 여기는 인사동 / 기부, but the bare
 * names stay in this folder for the older home component, so the renewal uses
 * its own `renewal-*` copies rather than overwriting them. The `common-*` ones are
 * shared by every site (icons/common).
 */
export const GRID_TILES: readonly HomeTile[] = [
  { screen: 'eat', label: "'인사' 뭐먹지", sub: '맛집 추천', icon: 'renewal-eat' },
  { screen: 'shop', label: "'인사' 뭐사지", sub: '쇼핑 추천', icon: 'renewal-shop' },
  { screen: 'lodging', label: '숙박안내', sub: '인사 숙소 모음', icon: 'renewal-lodging' },
  { screen: 'palace', label: '고궁안내', sub: '한국의 전통 궁', icon: 'renewal-palace' },
  { screen: 'about', label: '여기는 인사동', sub: '관광지 추천', icon: 'renewal-about' },
  { screen: 'hello', label: "안녕 '인사'", sub: "'인사' 소개", icon: 'renewal-hello' },
  { screen: 'help', label: "도와줘 '인사'", sub: '편의시설 안내', icon: 'renewal-help' },
  { screen: 'museum', label: '인사동 미술관', sub: '전시 안내', icon: 'renewal-museum' },
  { screen: 'exchange', label: '환율', sub: '환율 계산기', icon: 'common-exchange' },
  // ── slot 10: 지도 ⇄ 기부 ──
  { screen: 'transport', label: '교통안내', sub: '대중교통', icon: 'common-transport' },
  { screen: 'taxfree', label: 'TAX-FREE', sub: '면세혜택', icon: 'common-taxfree' },
];

/**
 * K-DRAMA soft-launch gate (2026-09-30).
 *
 * The screen behind it is not finished, so the home button is inert. It keeps
 * its art, its colour and its label — the only thing that changes is that the
 * tap goes nowhere, which is what was asked for: no 준비중 marker, no greying.
 *
 * Flip to false to go live; nothing else needs to change. The screen itself
 * (InsadongKiosk's `kdrama` route) is untouched and still reachable in code.
 */
export const KDRAMA_COMING_SOON = true;

/** Grid slot 10, chosen per kiosk by {@link useHasDonationTile}. */
export const MAP_TILE: HomeTile = { screen: 'map', label: '인사동 지도', sub: '탐나는전', icon: 'common-map' };
export const DONATION_TILE: HomeTile = { screen: 'donation', label: '기부', sub: '교복 기부', icon: 'renewal-donation' };

/** Where slot 10 sits in {@link GRID_TILES} (after 환율, before 교통안내). */
export const SLOT_10 = 9;

/** Home-tile screen id → Localization_Insa key for the 38px label line. */
export const TILE_LABEL_KEYS: Record<string, string> = {
  eat: 'MainButton_ToEat',
  shop: 'MainButton_ToBuy',
  lodging: 'MainButton_ToStay',
  palace: 'MainButton_Palace',
  about: 'MainButton_Here',
  hello: 'MainButton_Greeting',
  help: 'MainButton_ToHelp',
  museum: 'MainButton_ToGallery',
  exchange: 'MainButton_Exchange',
  map: 'MainButton_Map',
  donation: 'MainButton_Donation',
  transport: 'MainButton_Transport',
  taxfree: 'MainButton_TaxFree',
  ai_search: 'MainButton_AI',
  insarang: 'MainButton_Insarang',
  market: 'MainButton_Goods',
  events: 'MainButton_Event',
};

/**
 * Sheet keys for the renewal's 25px sub-caption line.
 *
 * ★ `_Subtext`, not `_Sub` (corrected 2026-09-30). The map was authored against
 * a guessed `_Sub` suffix and the sheet uses `_Subtext`, so `tExact` returned ''
 * for all seventeen and EVERY tile silently fell back to its Figma Korean — in
 * all eight languages, on every kiosk, since the renewal shipped. Nothing looked
 * broken because falling back is the designed behaviour for a missing row; only
 * reading the synced table showed it. Verified against the kiosk's own
 * translations table: e.g. MainButton_ToEat_Subtext is filled 8/8
 * ("맛집 추천" / "Restaurant Recommendations" / "おすすめのレストラン").
 *
 * `subOf` also tries a `_SubText` spelling, because the sheet really does spell
 * 뭐사지 that way — see there.
 *
 * `Goods` (the 위드마켓 quick card at W003) has NO row under any spelling, so it
 * is the one caption still served by its Korean fallback. Left pointing at the
 * consistent name so it starts working the day the operator adds it.
 */
export const TILE_SUB_KEYS: Record<string, string> = {
  eat: 'MainButton_ToEat_Subtext',
  shop: 'MainButton_ToBuy_Subtext',
  lodging: 'MainButton_ToStay_Subtext',
  palace: 'MainButton_Palace_Subtext',
  about: 'MainButton_Here_Subtext',
  hello: 'MainButton_Greeting_Subtext',
  help: 'MainButton_ToHelp_Subtext',
  museum: 'MainButton_ToGallery_Subtext',
  exchange: 'MainButton_Exchange_Subtext',
  map: 'MainButton_Map_Subtext',
  donation: 'MainButton_Donation_Subtext',
  transport: 'MainButton_Transport_Subtext',
  taxfree: 'MainButton_TaxFree_Subtext',
  ai_search: 'MainButton_AI_Subtext',
  insarang: 'MainButton_Insarang_Subtext',
  market: 'MainButton_Goods_Subtext',
  events: 'MainButton_Event_Subtext',
};

/**
 * The middle quick card is the ONE per-location difference on the renewal home:
 * 인사랑(준비중) at W001/W002, 위드마켓 at W003. Both Figma frames draw 인사랑 because
 * neither is a W003 frame; the kiosk config has carried this split since before
 * the renewal, so it drives the card rather than being hardcoded per frame.
 *
 * 인사랑 is 준비중 (rendered in full colour but inert); 위드마켓 is a live web screen.
 */
export const QUICK_SECOND: Record<string, { label: string; sub: string }> = {
  insarang: { label: '인사랑', sub: '굿즈 만들기' },
  market: { label: '위드마켓', sub: '마켓 구경하기' },
};

/**
 * Quick-card titles drop a trailing parenthetical.
 *
 * The sheet's MainButton_* rows were written for the pre-renewal grid, where one
 * line carried both name and descriptor — "'인사' 모하지(AI검색)", "인사랑(준비중)".
 * The renewal gives every card its own sub-line, so the parenthetical would be
 * said twice; 인사랑's 준비중 is already expressed by the card being inert.
 * Grid tiles are untouched — they still render the sheet row verbatim.
 */
export const stripParenthetical = (label: string): string =>
  label.replace(/\s*[(（][^)）]*[)）]\s*$/, '').trim() || label;

/** Label for a home button: sheet row first, Figma's Korean copy as the fallback. */
export function insadongLabel(screen: string, fallback: string, lang: SupportedLanguage): string {
  return (TILE_LABEL_KEYS[screen] ? tExact(TILE_LABEL_KEYS[screen] as string, lang) : '') || fallback;
}

/**
 * Sub-caption for a home button: sheet row first, Figma's Korean copy as the fallback.
 *
 * Two spellings are tried because the sheet carries both: fifteen rows are
 * `..._Subtext` and 뭐사지's is `MainButton_ToBuy_SubText`, with a capital T.
 * `tExact` is case-SENSITIVE, so without the second attempt that one tile
 * alone would keep falling back. Tolerating it here rather than hardcoding
 * the typo in the map means the tile keeps working whichever way the operator
 * eventually settles the sheet.
 */
export function insadongSub(screen: string, fallback: string, lang: SupportedLanguage): string {
  const key = TILE_SUB_KEYS[screen];
  if (!key) return fallback;
  return tExact(key, lang) || tExact(key.replace(/_Subtext$/, '_SubText'), lang) || fallback;
}
