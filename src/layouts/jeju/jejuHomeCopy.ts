/**
 * 제주 home's buttons — what each says, its art and where it goes — shared by the home (JejuHome)
 * and the side rail's 네비게이션 메뉴 (jejuMenu.ts), so the two read the same sheet rows.
 */
import type { KioskScreenId } from '@shared/types/kiosk';
import type { Lang } from '@renderer/lib/i18n';
import { t, tPlain, sheetText } from '@renderer/lib/loc';
import { DONATION_COMING_SOON, withComingSoon } from '@shared/config/donation';
import { JEJU_QURANG_LABEL, TAMNAO_LABEL, trimJoinDot } from './jejuEmbedLabels';

/**
 * Home-tile / card screen id → Localization_Jeju key, mirroring Osan's
 * TILE_LABEL_KEYS. Only the DISPLAY label is localized — `navigate()` keeps
 * receiving the Korean label, because that string is the analytics label and is
 * joined against the `buttons` table (see buttonCatalog).
 *
 * The home's own 운항 정보 board has no MainButton_* row in the sheet, so it keeps
 * its authored label. 탐나오 now HAS one, and the sheet has already caught up with
 * the two-tab redraw: MainButton_Tamnao reads 탐나오·제주큐랑 in all eight
 * languages, so the tile says the pair even though `navigate()` still receives
 * the CMS's 탐나오.
 *
 * MainButton_Cruise / SubButton_Cruise (운항정보 · 입·출항 정보) label the
 * 크루즈 운항 home tile on 여객터미널. The opened ferry board's header uses
 * CRUISE_TITLE → OP_Schedule_Title (see i18n TITLE_KEYS). On 제주공항 the
 * 운항정보 page still titles via MainButton_Airplane_Schedule.
 * Note the tile therefore READS 운항정보 while `navigate()` still receives
 * 크루즈 운항 — the CMS's button_type, and the only string the analytics join
 * matches on.
 *
 * MainButton_Greeting and MainButton_ToHelp used to render "안녕 '유산'" and
 * "도와줘 '유산'" here. That was NOT stale sheet data: Localization_Jeju is one
 * tab shared by 제주공항 and 제주유산문화센터, so both keys carry two rows and a
 * last-wins parser handed W008 the 유산 one. Both parsers now break the tie on
 * the mascot name — see LocalizationSyncParser.VENUE_MASCOTS and
 * sync-sheet.mjs jejuVenueScore. Nothing is overridden on this side.
 */
export const TILE_LABEL_KEYS: Partial<Record<string, string>> = {
  eat: 'MainButton_ToEat',
  shop: 'MainButton_ToBuy',
  lodging: 'MainButton_Accommodation',
  taxfree: 'MainButton_TaxFree',
  about: 'MainButton_Here',
  hello: 'MainButton_Greeting',
  help: 'MainButton_ToHelp',
  rentcar: 'MainButton_RentCar',
  cruise: 'MainButton_Cruise',
  exchange: 'MainButton_Exchange',
  donation: 'MainButton_Donation',
  localpay: 'MainButton_LocalCurrency',
  tamnao: 'MainButton_Tamnao',
  ai_search: 'MainButton_AI',
  market: 'MainButton_Goods',
  events: 'MainButton_Event',
};

/**
 * The descriptive second line under each tile/card title. Same resolution as the
 * titles: sheet first, authored `sub` as the fallback.
 *
 * 제주 is the only layout with two-line home tiles — Insadong/Osan/Hwaseong draw
 * a single label — so this map has no counterpart on the other kiosks.
 *
 * ★ The sheet spells these `MainButton_*_Subtext`, NOT `SubButton_*`. This map
 * asked for the latter and so EVERY entry missed: `t()` handed the key back,
 * `fromSheet` read that as "no row" and fell through to the authored Korean, and
 * the second line was hardcoded in all eight languages while looking wired.
 * Localization_Jeju carries 13 `_Subtext` rows, all filled 8/8, and no
 * `SubButton_*` at all (checked against localization-jeju.generated.ts).
 *
 * Both spellings are listed because the sheet has USED both — sync-sheet.mjs's
 * venue tie-break still documents SubButton_Greeting / SubButton_ToHelp /
 * SubButton_Accommodation as duplicated rows, which is what the tab held before
 * the rename. First hit wins, the same way i18n's TITLE_KEYS resolves its own
 * candidate lists, so a rename in either direction keeps working.
 *
 * Note 뭐사지's key really is `_SubText` with a capital T — the one row that
 * breaks the pattern, and that is the sheet's spelling, not a typo here.
 *
 * 탐나오's tile second line is `MainButton_Tamnao_Subtext`. `Tamnao_Subtitle` is
 * the PAGE subheader (prefixed "* "), not this map.
 */
export const TILE_SUB_KEYS: Partial<Record<string, string | readonly string[]>> = {
  eat: ['MainButton_ToEat_Subtext', 'SubButton_ToEat'],
  shop: ['MainButton_ToBuy_SubText', 'SubButton_ToBuy'],
  lodging: ['MainButton_Accommodation_Subtext', 'SubButton_Accommodation'],
  taxfree: ['MainButton_TaxFree_Subtext', 'SubButton_TaxFree'],
  about: ['MainButton_Here_Subtext', 'SubButton_Here'],
  hello: ['MainButton_Greeting_Subtext', 'SubButton_Greeting'],
  help: ['MainButton_ToHelp_Subtext', 'SubButton_ToHelp'],
  rentcar: ['MainButton_RentCar_Subtext', 'SubButton_RentCar'],
  cruise: ['MainButton_Cruise_Subtext', 'SubButton_Cruise'],
  exchange: ['MainButton_Exchange_Subtext', 'SubButton_Exchange'],
  donation: ['MainButton_Donation_Subtext', 'SubButton_Donation'],
  localpay: ['MainButton_LocalCurrency_Subtext', 'SubButton_LocalCurrency'],
  tamnao: 'MainButton_Tamnao_Subtext',
  ai_search: ['MainButton_AI_Subtext', 'SubButton_AI'],
  market: ['MainButton_Goods_Subtext', 'SubButton_Goods'],
  events: ['MainButton_Event_Subtext', 'SubButton_Event'],
};

export interface Tile {
  screen: KioskScreenId;
  /** Korean label — also the analytics label handed to navigate(). */
  label: string;
  /** Second line under the label. */
  sub: string;
  /** jejuIconUrl key — the exported 200×200 Figma plate — or a `common-*` one. */
  icon: string;
  /**
   * Plate colour painted BEHIND the art, at the grid's own 45px radius.
   *
   * Only 탐나오 needs it: its art is the 탐나오 app icon, a squircle drawn at
   * radius ~86, which among eleven 45px plates reads as a different kind of
   * control — a round button dropped into the grid. A plate in the icon's own
   * red fills the corners the squircle leaves transparent, so the tile is the
   * same 45px plate as its neighbours and the icon's roundness disappears into
   * it. Match this to the ART, not to a palette token.
   */
  plate?: string;
  /**
   * Shown but not tappable: the art is replaced by a plain grey plate and both
   * text lines by a single localized "Coming Soon" (see COMING_SOON_LABEL).
   */
  comingSoon?: boolean;
  /**
   * Display title that replaces the tile's usual label: the sheet's `key` row
   * when Localization_Jeju has one, else the authored `fallback` (per language,
   * via sheetText).
   */
  title?: { key: string; fallback: Partial<Record<Lang, string>> };
  /** Sheet row for the second line, in place of TILE_SUB_KEYS; the usual
   *  second line is the fallback when the row is missing. */
  subKey?: string;
  /** Per-language copy for {@link subKey}'s row while the sheet has none. */
  subFallback?: Partial<Record<Lang, string>>;
  /**
   * Drawn as a feature CARD, not a tile: W008's middle row (여기는 제주도 /
   * 안녕 / 제주공항 안내, 2026-10-29) is a second row of the three cards above —
   * same sizes, colours and type, in the same three slots, in every mode
   * (see MID_CARD_VARIANTS). The grid leaves that row's band to them.
   */
  wide?: boolean;
  /** 오늘의 날씨: the art is the live weather, and a tap opens the 날씨 panel
   *  instead of navigating. */
  liveWeather?: boolean;
}

/**
 * The title a {@link Tile.comingSoon} tile shows instead of its own name.
 * Hard-coded on purpose: these buttons were removed, so the sheet has no row
 * for them.
 */
export const COMING_SOON_LABEL: Record<Lang, string> = {
  ko: '준비중',
  en: 'Coming Soon',
  ja: '近日公開',
  zh: '敬请期待',
  zh_cn: '敬请期待',
  zh_tw: '敬請期待',
  vi: 'Sắp ra mắt',
  th: 'เร็วๆ นี้',
  ru: 'Скоро',
  id: 'Segera Hadir',
  es: 'Próximamente',
};

/**
 * The venue tile — the one grid tile that differs between the two 제주 venues.
 *
 * 제주공항 W008 draws 렌트카; 제주국제여객터미널 W009 draws 크루즈 운항, which opens
 * the ferry sailing board (JejuCruise). Apart from the help card (see cardsGrid),
 * every other button on the two homes is identical.
 *
 * Verified against the live CMS on 2026-08-24: `/api/kiosks/7/buttons` is
 * byte-for-byte W008's 21 rows with exactly this one changed (id 163, line 6
 * position 4), and the terminal's Figma home 6457:116495 draws a ship in the
 * same cell.
 *
 * `label` is the ANALYTICS label — `navigate()` hands it straight to the buttons
 * join, so it must stay byte-identical to the CMS's `button_type` (see
 * buttonCatalog's SLOT_OVERRIDES). The label the visitor READS comes from
 * TILE_LABEL_KEYS via the sheet, and the two are allowed to differ.
 */
const RENTCAR_TILE: Tile = { screen: 'rentcar', label: '렌트카', sub: '간편 예약', icon: 'tile-rentcar' };
const CRUISE_TILE: Tile = { screen: 'cruise', label: '크루즈 운항', sub: '입·출항 정보', icon: 'tile-cruise' };

/**
 * The 안녕/도와줘 tiles carry the venue's MASCOT in their analytics labels, so
 * they too are per-venue: W008/W009's CMS rows read 하영, W011's read 유산
 * (`/api/kiosks/8/buttons` ids 182/183, verified 2026-08-24). Like the venue
 * tile's label, these must stay byte-identical to the CMS `button_type`
 * (ASCII apostrophes); the label the visitor READS still comes from
 * TILE_LABEL_KEYS via the sheet, whose mascot tie-break already answers
 * per-layout.
 */
interface TileMascot {
  hello: string;
  helloSub: string;
  help: string;
}
const HAYOUNG_LABELS: TileMascot = { hello: "안녕 '하영'", helloSub: '하영 소개', help: "도와줘 '하영'" };
const YUSAN_LABELS: TileMascot = { hello: "안녕 '유산'", helloSub: '유산 소개', help: "도와줘 '유산'" };

/** Shared by every venue's grid — see the plate note on {@link Tile}. */
const TAMNAO_TILE: Tile = { screen: 'tamnao', label: '탐나오', sub: '제주공공플랫폼', icon: 'tile-tamnao', plate: '#e8534c' };

/** The 12 grid tiles, in Figma reading order (4 columns × 3 rows). */
const tilesWith = (venue: Tile, m: TileMascot = HAYOUNG_LABELS): Tile[] => [
  { screen: 'eat',      label: "'제주'뭐먹지", sub: '맛집 추천',      icon: 'tile-eat'      },
  { screen: 'shop',     label: "'제주'뭐사지", sub: '쇼핑 추천',      icon: 'tile-shop'     },
  { screen: 'lodging',  label: '숙박안내',     sub: '제주 숙소 모음', icon: 'tile-lodging'  },
  { screen: 'taxfree',  label: 'TAX-FREE',    sub: '면세혜택',       icon: 'common-taxfree' },
  { screen: 'about',    label: '여기는 제주도', sub: '관광지 추천',    icon: 'tile-about'    },
  { screen: 'hello',    label: m.hello,        sub: m.helloSub,       icon: 'tile-hello'    },
  { screen: 'help',     label: m.help,          sub: '편의시설 안내',  icon: 'tile-help'     },
  venue,
  { screen: 'exchange', label: '환율',         sub: '환율계산기',     icon: 'common-exchange' },
  { screen: 'donation', label: '기부',         sub: '교복 기부',      icon: 'tile-donation' },
  TAMNAO_TILE,
  { screen: 'localpay', label: '지역화폐',     sub: '탐나는전',       icon: 'tile-localpay' },
];

/** The FillMe button's caption when the sheet has no MainButton_SmartHealthCare. */
export const FILLME_LABEL_FALLBACK: Partial<Record<Lang, string>> = {
  ko: '필미', en: 'FillMe', ja: 'FillMe', zh: 'FillMe', vi: 'FillMe', th: 'FillMe', ru: 'FillMe', id: 'FillMe',
};

/** W008's 도와줘 tile reads 제주공항 안내 (2026-10-28): the sheet's
 *  MainButton_Airport_Guide row when it exists, else this copy. Its second line
 *  is MainButton_Airport_Guide_SubText. Display only —
 *  `navigate()` still receives the CMS's 도와줘 label, so analytics are unchanged. */
const AIRPORT_HELP_TITLE_FALLBACK: Record<Lang, string> = {
  ko: '제주공항 안내',
  en: 'Jeju Airport Guide',
  ja: '済州空港案内',
  zh: '济州机场指南',
  zh_cn: '济州机场指南',
  zh_tw: '濟州機場指南',
  vi: 'Hướng dẫn Sân bay Jeju',
  th: 'คู่มือสนามบินเชจู',
  ru: 'Гид по аэропорту Чеджу',
  id: 'Panduan Bandara Jeju',
  es: 'Guía del Aeropuerto de Jeju',
};

/** W009's 도와줘 card reads 여객터미널 안내: the sheet's MainButton_Terminal_Guide
 *  row when it exists, else this copy. Display only — `navigate()` still receives
 *  the CMS's 도와줘 label, so analytics are unchanged. */
const TERMINAL_HELP_TITLE_FALLBACK: Record<Lang, string> = {
  ko: '여객터미널 안내',
  en: 'Passenger Terminal Guide',
  ja: '旅客ターミナル案内',
  zh: '客运码头指南',
  zh_cn: '客运码头指南',
  zh_tw: '客運碼頭指南',
  vi: 'Hướng dẫn bến tàu khách',
  th: 'คู่มือท่าเรือโดยสาร',
  ru: 'Гид по пассажирскому терминалу',
  id: 'Panduan Terminal Penumpang',
  es: 'Guía de la terminal de pasajeros',
};

/** 오늘의 날씨 tile copy until Localization_Jeju has MainButton_Weather rows. */
const WEATHER_TITLE_FALLBACK: Partial<Record<Lang, string>> = {
  ko: '오늘의 날씨', en: "Today's Weather", ja: '今日の天気', zh: '今日天气', zh_cn: '今日天气',
  zh_tw: '今日天氣', vi: 'Thời tiết hôm nay', th: 'สภาพอากาศวันนี้', ru: 'Погода сегодня',
  id: 'Cuaca Hari Ini', es: 'El tiempo hoy',
};
const WEATHER_SUB_FALLBACK: Partial<Record<Lang, string>> = {
  ko: '제주 날씨 예보', en: 'Jeju forecast', ja: '済州の天気予報', zh: '济州天气预报', zh_cn: '济州天气预报',
  zh_tw: '濟州天氣預報', vi: 'Dự báo thời tiết Jeju', th: 'พยากรณ์อากาศเชจู', ru: 'Прогноз в Чеджу',
  id: 'Prakiraan cuaca Jeju', es: 'Pronóstico de Jeju',
};

/* Localization_Jeju_v3 gives the split its own rows: the title is
   MainButton_jejuQrang_airport, and the second line shares 탐나오's
   MainButton_Tamnao_Subtext (the sheet keeps one subtext for both buttons). */
const QURANG_TILE: Tile = {
  screen: 'jejuqrang',
  label: '제주큐랑',
  sub: TAMNAO_TILE.sub,
  // The white 제주큐랑 wordmark baked onto a plate in the kiosk orange
  // (#ff7f0f), like the other tile exports — the wordmark alone is white on
  // transparent and would vanish on the grid's white panel.
  icon: 'tile-jejuqrang',
  title: { key: 'MainButton_jejuQrang_airport', fallback: JEJU_QURANG_LABEL },
  subKey: 'MainButton_Tamnao_Subtext',
};
const WEATHER_TILE: Tile = {
  screen: 'weather',
  label: '오늘의 날씨',
  sub: '제주 날씨 예보',
  icon: '',
  title: { key: 'MainButton_Weather', fallback: WEATHER_TITLE_FALLBACK },
  subKey: 'MainButton_Weather_Subtext',
  subFallback: WEATHER_SUB_FALLBACK,
  liveWeather: true,
};

/**
 * The 4 · 3 · 4 grid shared by W008 제주공항 (2026-10-29) and W009
 * 제주국제여객터미널:
 *  · row 1 — 뭐먹지 · 뭐사지 · 숙박안내 · 제주큐랑 (split off 탐나오, in the cell
 *    지역화폐 held);
 *  · row 2 — 여기는 제주도 · 안녕 · the venue's help card, drawn as a second row
 *    of the three feature cards (same sizes and design, every mode);
 *  · row 3 — 환율 · 지역화폐 · the venue tile · 오늘의 날씨 (opens the 날씨 panel).
 * 위드마켓 / TAX-FREE / 기부 are gone, and the card above reads 탐나오 alone
 * (TAMNAO_CARDS).
 *
 * This order does not match either venue's `buttons` CMS rows, so a grid with
 * cards skips the CMS reorder (see `orderedTiles` below).
 *
 * Both grids are built once at module scope: `useOrderedTiles` memoises on the
 * array it is handed, so building one per render would re-run the CMS join — and
 * re-log its diagnostics — on every tick of the home clock.
 */
const cardsGrid = (venue: Tile, helpCard: (help: Tile) => Tile): Tile[] => {
  const shared = tilesWith(venue);
  const pick = (screen: KioskScreenId): Tile => shared.find((tile) => tile.screen === screen)!;
  return [
    pick('eat'), pick('shop'), pick('lodging'), QURANG_TILE,
    { ...pick('about'), wide: true }, { ...pick('hello'), wide: true }, { ...helpCard(pick('help')), wide: true },
    pick('exchange'), pick('localpay'), venue, WEATHER_TILE,
  ];
};

export const TILES_AIRPORT = cardsGrid(RENTCAR_TILE, (help) => ({
  ...help,
  // The terminal illustration, transparent — drawn as-is in the card's art box.
  icon: 'card-airport-guide',
  title: { key: 'MainButton_Airport_Guide', fallback: AIRPORT_HELP_TITLE_FALLBACK },
  subKey: 'MainButton_Airport_Guide_SubText',
}));

/* The second line stays the shared 편의시설 안내 row. The art is the ferry terminal
   illustration, its pink plate baked in like the tile exports. */
const TILES_TERMINAL = cardsGrid(CRUISE_TILE, (help) => ({
  ...help,
  icon: 'card-terminal-guide',
  title: { key: 'MainButton_Terminal_Guide', fallback: TERMINAL_HELP_TITLE_FALLBACK },
}));

/**
 * W011 세계자연유산본부 — no longer W009's grid. The 2026-09 redesign (Figma
 * 6792:126444) dropped 숙박안내 / 크루즈 운항 / 지역화폐 and put three venue-own
 * tiles in their cells: 제주세계유산 (row 1), 거문오름 예약 (row 2 — the slot the
 * per-venue tile used to fill), 제주세계유산센터 (row 3, sliding 탐나오 to the
 * last cell). Written out in full because the venue now differs in FOUR slots,
 * which is past what tilesWith's single venue parameter can say.
 *
 * The frame's own tile subtitles are stale placeholders (면세혜택 under eleven of
 * twelve tiles), so the three new subs here are authored, not transcribed. All
 * three icons are the designer's exports with the plate baked in (same pattern as
 * every other tile-*.png). None of the three has a CMS `buttons` row or a
 * MainButton_* sheet key yet — until those land, clicks log label-only (see
 * buttonCatalog's W011 note) and the grid keeps this authored order.
 *
 * heritage opens JejuHeritage (제주 유네스코 유산, 6908:51916) and geomun opens
 * JejuGeomun (6935:69555); heritage_center still falls through to the
 * JejuScreen scaffold in JejuKiosk until its frame lands.
 */
const TILES_HERITAGE: Tile[] = [
  { screen: 'eat',      label: "'제주'뭐먹지",   sub: '맛집 추천',        icon: 'tile-eat'      },
  { screen: 'shop',     label: "'제주'뭐사지",   sub: '쇼핑 추천',        icon: 'tile-shop'     },
  { screen: 'heritage', label: '제주세계유산',    sub: '유네스코 세계유산', icon: 'tile-heritage' },
  { screen: 'taxfree',  label: 'TAX-FREE',      sub: '면세혜택',         icon: 'common-taxfree' },
  { screen: 'about',    label: '여기는 제주도',   sub: '관광지 추천',      icon: 'tile-about'    },
  { screen: 'hello',    label: YUSAN_LABELS.hello, sub: YUSAN_LABELS.helloSub, icon: 'tile-hello' },
  { screen: 'help',     label: YUSAN_LABELS.help, sub: '편의시설 안내',    icon: 'tile-help'     },
  { screen: 'geomun',   label: '거문오름 예약',   sub: '탐방 예약',        icon: 'tile-geomun'   },
  { screen: 'exchange', label: '환율',           sub: '환율계산기',       icon: 'common-exchange' },
  { screen: 'donation', label: '기부',           sub: '교복 기부',        icon: 'tile-donation' },
  { screen: 'heritage_center', label: '제주세계유산센터', sub: '센터 안내', icon: 'tile-heritage-center' },
  TAMNAO_TILE,
];

/**
 * Which grid a 제주 kiosk draws, by kiosk id.
 *
 * Keyed by KIOSK, not by layout: W008 and W009 deliberately share the
 * JEJU_AIRPORT layout (one 제주 design, two venues — see KioskLayoutId), so the
 * layout cannot tell them apart and this is the level their venue tile and help
 * card differ at.
 * A kiosk with no entry gets the airport grid.
 */
export const TILES_BY_KIOSK: Partial<Record<string, Tile[]>> = { W009: TILES_TERMINAL, W011: TILES_HERITAGE };

export interface CardDef {
  screen: KioskScreenId;
  label: string;
  sub: string;
  icon: string;
  /** Key into the per-card position/colour rules in JejuHome.module.css. */
  variant: 'cardAi' | 'cardMarket' | 'cardTamnao' | 'cardEvents';
  /** Display title in place of TILE_LABEL_KEYS' (see {@link Tile.title}). */
  title?: { key: string; fallback: Partial<Record<Lang, string>> };
}

export const CARDS: CardDef[] = [
  { screen: 'ai_search', label: "'제주' 뭐하지", sub: 'AI 검색하기', icon: 'card-ai',     variant: 'cardAi'     },
  { screen: 'market',    label: '위드마켓',      sub: '굿즈 만들기', icon: 'card-market', variant: 'cardMarket' },
  { screen: 'events',    label: '제주도 이벤트',  sub: '제주행사',    icon: 'card-events', variant: 'cardEvents' },
];

/** W008/W009: 탐나오 in the 위드마켓 card's slot — see cardsGrid. 제주큐랑 has
 *  its own grid tile now, so the card names 탐나오 alone from the sheet's
 *  MainButton_Tamnao_airport row, not the MainButton_Tamnao pair W011 still
 *  shows. Its second line stays MainButton_Tamnao_Subtext. */
export const TAMNAO_CARDS: CardDef[] = CARDS.map((card) =>
  card.screen === 'market'
    ? {
        screen: 'tamnao',
        label: TAMNAO_TILE.label,
        sub: TAMNAO_TILE.sub,
        icon: TAMNAO_TILE.icon,
        variant: 'cardTamnao',
        title: { key: 'MainButton_Tamnao_airport', fallback: TAMNAO_LABEL },
      }
    : card,
);

/** The grid a 제주 kiosk's home draws — see {@link TILES_BY_KIOSK}. */
export const jejuTilesFor = (kioskId: string): Tile[] => TILES_BY_KIOSK[kioskId] ?? TILES_AIRPORT;

/** The top card row that goes with a grid: a grid with a card row (W008/W009) names 탐나오
 *  in 위드마켓's slot — see {@link TAMNAO_CARDS}. */
export const jejuCardsFor = (tiles: readonly Tile[]): CardDef[] =>
  tiles.some((tile) => tile.wide) ? TAMNAO_CARDS : CARDS;

/**
 * Resolve one of the two tile lines: the sheet's value, else the authored one.
 *
 * A map entry may list SEVERAL keys — the sheet has spelled the subtitle rows
 * two different ways (see TILE_SUB_KEYS) — and the first that resolves wins.
 * Only ONE is ever present in a given table, so the order is a spelling
 * fallback rather than a precedence rule, the same shape i18n's TITLE_KEYS uses
 * for the same reason.
 */
const fromSheet = (
  map: Partial<Record<string, string | readonly string[]>>,
  screen: string,
  authored: string,
  lang: Lang,
  resolve: (key: string, lang: Lang) => string = t,
): string => {
  const spec = map[screen];
  if (!spec) return authored;
  for (const key of typeof spec === 'string' ? [spec] : spec) {
    // `t()` answers the sheet's Korean for a language it has no cell for, and
    // the key itself when the row is gone entirely — the latter is what the
    // fallback is for. Some rows are authored blank, so guard '' too.
    const value = resolve(key, lang);
    if (value && value !== key) return value;
  }
  return authored;
};

/** Display label: the sheet's when the tile has a key, else the authored one. */
export const jejuLabel = (screen: string, authored: string, lang: Lang): string =>
  fromSheet(TILE_LABEL_KEYS, screen, authored, lang);

/* `tPlain` for the second line: several Localization rows are authored as
   bullet lines ("* …") and that marker is spreadsheet formatting, not copy —
   rendering it under a tile title shows a stray glyph whose shape changes with
   the language. Titles keep `t()`; none of them carry a marker. */
export const jejuSub = (screen: string, authored: string, lang: Lang): string =>
  fromSheet(TILE_SUB_KEYS, screen, authored, lang, tPlain);

export function jejuTileLabel(tile: Tile, lang: Lang): string {
  if (tile.comingSoon) return COMING_SOON_LABEL[lang];
  if (tile.title) return trimJoinDot(sheetText(tile.title.key, lang, tile.title.fallback));
  const base = jejuLabel(tile.screen, tile.label, lang);
  return tile.screen === 'donation' && DONATION_COMING_SOON ? withComingSoon(base, lang) : base;
}

export const jejuTileSub = (tile: Tile, lang: Lang): string =>
  (tile.subKey && sheetText(tile.subKey, lang, tile.subFallback)) || jejuSub(tile.screen, tile.sub, lang);

export const jejuCardLabel = (card: CardDef, lang: Lang): string =>
  card.title
    ? trimJoinDot(sheetText(card.title.key, lang, card.title.fallback))
    : jejuLabel(card.screen, card.label, lang);

/* FillMe's caption: the sheet's MainButton_SmartHealthCare (스마트 헬스케어),
   else the brand name it used to print. */
export const jejuFillmeLabel = (lang: Lang): string =>
  sheetText('MainButton_SmartHealthCare', lang, FILLME_LABEL_FALLBACK);
