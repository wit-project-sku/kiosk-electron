/**
 * 혜화 home's buttons — what each says, its art and where it goes — shared by the home (HyehwaHome)
 * and the side rail's 네비게이션 메뉴 (hyehwaMenu.ts), so the two read the same sheet rows.
 */
import type { SupportedLanguage } from '@shared/types/kiosk';
import { commonIconUrl } from '@renderer/assets/icons/common';
import { hyehwaIconUrl } from '@renderer/assets/icons/hyehwa';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { screenTitle } from '@renderer/lib/i18n';
import { sheetText } from '@renderer/lib/loc';
import { HYEHWA_LISTS, HYEHWA_PICK, HYEHWA_SIGHTS, isHyehwaList, type HyehwaListId } from './hyehwaShops';

/** A button's two lines: sheet keys, and the Korean shown while the sheet has no such row. */
export interface HomeItem {
  key: string;
  label: string;
  subKey: string;
  sub: string;
}

const item = (key: string, label: string, sub: string, subKey = `${key}_Subtext`): HomeItem => ({
  key,
  label,
  subKey,
  sub,
});

export type HyehwaTileTarget = HyehwaListId | 'eat' | 'about' | 'donation' | 'stories' | 'taxfree' | 'events' | 'transport' | 'market';

export type HyehwaTile = HomeItem & { opens?: HyehwaTileTarget; art?: string | undefined };

/**
 * The twelve grid tiles. `opens` is the tile's screen; without it the tile is drawn but inert. `art`
 * is its picture: 롯데's for 꿀Pick, the common one for 교통안내, 혜화's own for the rest.
 */
export const GRID_TILES: ReadonlyArray<HyehwaTile> = [
  // 고궁안내 until 2026-12-17; 극장안내 until 2026-12-22; first tile since 2026-12-22.
  {
    ...item('MainButton_Theater', '혜화동 공연장', '혜화 공연장 모음'),
    opens: 'theater',
    art: hyehwaIconUrl('tile-theater'),
  },
  // 뭐먹지 and 뭐사지 in one since 2026-12-23 (HyehwaPick).
  {
    ...item('MainButton_Pick', "'혜화' 꿀Pick", '맛집·쇼핑 추천'),
    opens: 'eat',
    art: lotteIconUrl('home-btn-eat'),
  },
  {
    ...item('MainButton_ToStay', '숙박안내', '혜화 숙소 모음'),
    opens: 'lodging',
    art: hyehwaIconUrl('tile-lodging'),
  },
  // 혜화 극장 until 2026-12-17; in the second row until 2026-12-23, where 위드마켓 is now.
  {
    ...item('MainButton_ToGallery', '혜화 미술관', '전시관·미술관 안내'),
    opens: 'museum',
    art: hyehwaIconUrl('tile-museum'),
  },
  {
    ...item('MainButton_Here', '여기는 혜화', '관광지 추천'),
    opens: 'about',
    art: hyehwaIconUrl('tile-here'),
  },
  {
    ...item('MainButton_Greeting', "안녕 '혜화'", "'혜화' 소개"),
    art: hyehwaIconUrl('tile-hello'),
  },
  {
    ...item('MainButton_ToHelp', "도와줘 '혜화'", '편의시설 안내'),
    opens: 'help',
    art: hyehwaIconUrl('tile-help'),
  },
  // A quick card until 2026-12-23.
  {
    ...item('MainButton_WITH_Market', '위드마켓', '굿즈 만들기'),
    opens: 'market',
    art: hyehwaIconUrl('tile-market'),
  },
  {
    // 기부 until 2026-12-21; 오늘의 사연 is the third quick card now.
    ...item('MainButton_Event', '혜화 이벤트', '혜화 행사'),
    opens: 'events',
    art: hyehwaIconUrl('tile-events'),
  },
  {
    ...item('MainButton_Transport', '교통안내', '대중교통'),
    opens: 'transport',
    art: commonIconUrl('common-transport'),
  },
  {
    ...item('MainButton_Donation', '기부', '교복 기부'),
    opens: 'donation',
    art: hyehwaIconUrl('tile-donation'),
  },
  {
    ...item('MainButton_TaxFree', 'TAX-FREE', '면세 혜택'),
    opens: 'taxfree',
    art: hyehwaIconUrl('tile-taxfree'),
  },
];

/** The three quick cards: 뭐하지 (혜화's own robot), 연극 안내 and 오늘의 사연. */
export const QUICK_CARDS = [
  {
    ...item('MainButton_AI', "'혜화' 뭐하지", 'AI 검색하기'),
    art: hyehwaIconUrl('card-ai'),
    opens: 'ai_search',
  },
  {
    // 위드마켓 until 2026-12-23 (now a tile).
    ...item('MainButton_Play', '연극 안내', '연극 티켓예매'),
    art: hyehwaIconUrl('card-play'),
  },
  {
    // 혜화 이벤트 until 2026-12-21 (now a tile). The card version of 롯데's 사연 art.
    ...item('MainButton_Story', '오늘의 사연', '여러분의 이야기'),
    art: lotteIconUrl('card-story'),
    opens: 'stories',
  },
] as const;

/** A sheet row, with the Korean shown while the sheet has no such row. */
export function hyehwaText(key: string, ko: string, lang: SupportedLanguage): string {
  return sheetText(key, lang, { ko });
}

/** The Korean screen title a tile opens with, when its screen has one (lists · 꿀Pick · 여기는 혜화). */
export function tileScreenTitle(tile: HyehwaTile): string | undefined {
  const { opens } = tile;
  if (opens === 'about') return HYEHWA_SIGHTS.title;
  if (opens === 'eat') return HYEHWA_PICK.title;
  return opens && isHyehwaList(opens) ? HYEHWA_LISTS[opens].title : undefined;
}

/** A tile's label line: its screen's title when it has one, else its sheet row. */
export function tileLabel(tile: HyehwaTile, lang: SupportedLanguage): string {
  const title = tileScreenTitle(tile);
  return title ? screenTitle(title, lang) : hyehwaText(tile.key, tile.label, lang);
}

/** 스마트 헬스케어 (FillMe) and 화장실 — the home's two bottom buttons. */
export const FILLME_LABEL = { key: 'MainButton_SmartHealthCare', ko: '스마트 헬스케어' };
export const RESTROOM_LABEL = { key: 'MainButton_WC', ko: '화장실' };
