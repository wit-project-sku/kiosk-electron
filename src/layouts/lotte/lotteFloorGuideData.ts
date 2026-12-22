/**
 * 층별안내 data — GET /api/lotte/floor-guide through window.api.lotte.getFloorGuide (LotteService),
 * and the screen's names for buildings, floors and category chips (Figma 도면 25:2825).
 *
 * The API speaks Korean and English only; every other language reads the English. The screen's own
 * words (names, chips, notes) come from the 롯데 sheet's Localization_Lotte rows (`FloorGuide_*`,
 * 8 languages) through `sx`, the ko/en here standing in while a row is missing.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { isOk } from '@shared/types/result';
import type { Lang } from '@renderer/lib/i18n';
import { lt } from './lotteText';
import type {
  LotteFloorBuilding,
  LotteFloorGuide,
  LotteFloorLabel,
  LotteFloorMap,
  LotteFloorPin,
  LotteFloorText,
} from '@shared/types/lotte';

export type FloorLang = 'ko' | 'en';
export const floorLang = (lang: string): FloorLang => (lang === 'ko' ? 'ko' : 'en');
export const pick = (t: LotteFloorText, lang: FloorLang): string =>
  lang === 'ko' ? t.kr : t.en || t.kr;

/** The app language → the plan name's column (the shop table's suffixes). */
const FLOOR_TEXT_KEY: Record<string, keyof LotteFloorText> = {
  ko: 'kr',
  en: 'en',
  ja: 'jp',
  zh: 'ch',
  vi: 'vn',
  id: 'id',
  th: 'th',
  ru: 'ru',
};
/** A plan name in the visitor's language (all 8), else the English, else the Korean. */
export const floorText = (t: LotteFloorText, lang: string): string =>
  (t[FLOOR_TEXT_KEY[lang] ?? 'en'] || '').trim() || t.en || t.kr;
type Copy = { ko: string; en: string };
export const tx = (c: Copy, lang: FloorLang): string => c[lang];

/** Screen copy with its sheet row. */
export type SheetCopy = Copy & { key: string };
/**
 * The sheet's cell for this language (`lang` is the visitor's, all 8), else the authored ko/en —
 * English for every language but Korean, as before the sheet had the row.
 */
export const sx = (c: SheetCopy, lang: string): string =>
  lt(c.key, lang as Lang, { ko: c.ko, [lang]: lang === 'ko' ? c.ko : c.en });

/** Tab and badge names (the 도면 frames' own: '잠실점 4F', '건대스타시티점 1F'). */
const BUILDING_NAME: Record<LotteFloorBuilding, SheetCopy> = {
  WORLD_MALL: { key: 'FloorGuide_Building_WorldMall', ko: '롯데월드몰', en: 'LOTTE WORLD MALL' },
  LOTTE_TOWER: { key: 'FloorGuide_Building_Tower', ko: '롯데월드타워', en: 'LOTTE WORLD TOWER' },
  DEPT_JAMSIL: { key: 'FloorGuide_Building_Jamsil', ko: '잠실점', en: 'JAMSIL' },
  LOTTE_WORLD: { key: 'FloorGuide_Building_LotteWorld', ko: '롯데월드', en: 'LOTTE WORLD' },
  DEPT_CHEONGNYANGNI: {
    key: 'FloorGuide_Building_Cheongnyangni',
    ko: '청량리점',
    en: 'CHEONGNYANGNI',
  },
  DEPT_KONDAE: {
    key: 'FloorGuide_Building_StarCity',
    ko: '건대스타시티점',
    en: 'KONKUK STAR CITY',
  },
  CINEMA_HONGDAE: { key: 'FloorGuide_Building_Hongdae', ko: '홍대입구점', en: 'HONGDAE' },
};
export const buildingName = (b: LotteFloorBuilding, lang: string): string =>
  sx(BUILDING_NAME[b], lang);

/**
 * Buildings whose `zoomOnly` names show at every zoom (2026-12-07). 롯데월드's plans mark 115 of
 * their 125 names zoomOnly — every ride and restaurant — so at 1× its floors read blank. 월드몰 and
 * 잠실점 keep the rule: their ~500 / ~100 zoomOnly names are small store cells that overlap at 1×.
 */
const NAMES_AT_EVERY_ZOOM: ReadonlySet<LotteFloorBuilding> = new Set<LotteFloorBuilding>([
  'LOTTE_WORLD',
]);
export const namesAtEveryZoom = (b: LotteFloorBuilding | undefined): boolean =>
  !!b && NAMES_AT_EVERY_ZOOM.has(b);

const MAGIC_CHIP: SheetCopy = { key: 'FloorGuide_Floor_Magic', ko: '매직', en: 'MAGIC' };
const MAGIC_NAME: SheetCopy = {
  key: 'FloorGuide_Floor_MagicIsland',
  ko: '매직아일랜드',
  en: 'MAGIC ISLAND',
};

/** The floor row's chip: 'B1F' → 'B1' as the frames write basements; 롯데월드's MAGIC → 매직. */
export function floorChip(floor: string, lang: string): string {
  if (floor === 'MAGIC') return sx(MAGIC_CHIP, lang);
  return /^B\d+F$/.test(floor) ? floor.slice(0, -1) : floor;
}
/** The badge and info card: the chip, except MAGIC → 매직아일랜드. */
export function floorName(floor: string, lang: string): string {
  if (floor === 'MAGIC') return sx(MAGIC_NAME, lang);
  return floorChip(floor, lang);
}

/**
 * The category chips in the frames' order (5 × 2); a building shows the ones its pins carry. The
 * ko/en names are also what the search matches; the chip shows the sheet's row.
 */
const CATEGORIES: readonly { code: string; name: SheetCopy }[] = [
  { code: 'RESTROOM', name: { key: 'FloorGuide_Cat_Restroom', ko: '화장실', en: 'Restrooms' } },
  { code: 'ELEVATOR', name: { key: 'FloorGuide_Cat_Elevator', ko: '엘리베이터', en: 'Elevators' } },
  {
    code: 'ESCALATOR',
    name: { key: 'FloorGuide_Cat_Escalator', ko: '에스컬레이터', en: 'Escalators' },
  },
  { code: 'INFO', name: { key: 'FloorGuide_Cat_Info', ko: '안내·분실물', en: 'Info · Lost' } },
  {
    code: 'NURSING',
    name: { key: 'FloorGuide_Cat_Nursing', ko: '유아휴게실', en: 'Nursing room' },
  },
  { code: 'LOCKER', name: { key: 'FloorGuide_Cat_Locker', ko: '물품보관', en: 'Lockers' } },
  { code: 'ATM', name: { key: 'FloorGuide_Cat_Atm', ko: 'ATM·환전', en: 'ATM · Exchange' } },
  {
    code: 'TAX_REFUND',
    name: { key: 'FloorGuide_Cat_TaxRefund', ko: '택스리펀드', en: 'Tax refund' },
  },
  {
    code: 'ATTRACTION',
    name: { key: 'FloorGuide_Cat_Attraction', ko: '어트랙션', en: 'Attractions' },
  },
  { code: 'FOOD', name: { key: 'FloorGuide_Cat_Food', ko: '식당·카페', en: 'Food · Cafe' } },
  { code: 'GIFT', name: { key: 'FloorGuide_Cat_Gift', ko: '기프트샵', en: 'Gift shops' } },
  { code: 'SHOPPING', name: { key: 'FloorGuide_Cat_Shopping', ko: '쇼핑', en: 'Shopping' } },
];
const CHIP_LIMIT = 10;

export interface FloorChip {
  code: string;
  label: string;
}

/** The chips this building can light up — categories present on any of its floors, ≤ 10. */
export function buildingChips(guide: LotteFloorGuide, lang: string): FloorChip[] {
  const present = new Set(guide.floors.flatMap((f) => f.pins.map((p) => p.category)));
  return CATEGORIES.filter((c) => present.has(c.code))
    .slice(0, CHIP_LIMIT)
    .map((c) => ({ code: c.code, label: sx(c.name, lang) }));
}
export const categoryName = (code: string, lang: string): string => {
  const c = CATEGORIES.find((x) => x.code === code);
  return c ? sx(c.name, lang) : code;
};

/** '화장실 2곳' — the sheet's count line. */
const COUNT: SheetCopy = {
  key: 'FloorGuide_Selected_Count',
  ko: '{name} {count}곳',
  en: '{name} {count}',
};
export const countLine = (name: string, n: number, lang: string): string =>
  sx(COUNT, lang).replace('{name}', name).replace('{count}', String(n));

/** A category's pins on one floor. */
export const categoryPins = (floor: LotteFloorMap, code: string): LotteFloorPin[] =>
  floor.pins.filter((p) => p.category === code);

/** "화장실 1곳 · 장애인 화장실 1곳" — the floor's pins of a category, grouped by name. */
export function countByName(pins: readonly LotteFloorPin[], lang: string): string {
  const counts = new Map<string, number>();
  for (const p of pins) {
    const name = floorText(p.name, lang) || p.type;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, n]) => countLine(name, n, lang)).join(' · ');
}

/**
 * 번호 핀 — 롯데월드's rides, restaurants and shops, drawn as the 도면 draws them (도면핀/어트랙션 ·
 * 푸드 · 기프트, 25:5399~5403): a circle in the category's colour, a white ring 3/64 of it, the
 * number in white Bold 28/64 of it, the name underneath. The SVG has none of this; it comes from
 * the pins' `number`. Facility icons (`size` set) are in the SVG already.
 */
export const isNumberPin = (p: LotteFloorPin): boolean => p.number != null && p.size == null;
const NUMBER_PIN_FILL: Record<string, string> = {
  ATTRACTION: '#E0483E',
  FOOD: '#D6409F',
  GIFT: '#6E56CF',
};
export const numberPinFill = (category: string | null): string =>
  (category && NUMBER_PIN_FILL[category]) || '#5E5955';
/** ~22 px of an 1820 plan — what most 롯데월드 floors draw. */
const NUMBER_PIN_RADIUS = 22 / 1820;
/**
 * A floor's 번호 핀 radius, as a ratio of the plan's width. The API gives these pins no size, but
 * it sets each one's name with the top of its box on the circle's bottom (the 도면's 핀 over 이름),
 * so that gap is the radius: 16.9 px on 롯데월드 1F's 1820 (43 pins, drawn smaller), 21.6~24 on the
 * other floors — the frames' own sizes.
 */
export function numberPinRadius(floor: LotteFloorMap): number {
  const gaps: number[] = [];
  for (const p of floor.pins) {
    if (!isNumberPin(p) || !p.labelId) continue;
    const box = floor.labels.find((l) => l.id === p.labelId)?.box;
    const gap = box ? ((box[1] - p.y) * floor.height) / floor.width : 0;
    if (gap > 0) gaps.push(gap);
  }
  gaps.sort((a, b) => a - b);
  return gaps[gaps.length >> 1] ?? NUMBER_PIN_RADIUS;
}

/** The default floor: the kiosk's own (현위치) where this building has it, else 1F, else the lowest. */
export const defaultFloor = (guide: LotteFloorGuide): string =>
  guide.floors.find((f) => f.floor === guide.here?.floor)?.floor ??
  guide.floors.find((f) => f.floor === '1F')?.floor ??
  guide.floors[0]?.floor ??
  '';

/** The building that opens first: the one the kiosk stands in, else the first. */
export const defaultGuide = (guides: LotteFloorGuide[]): LotteFloorGuide | null =>
  guides.find((g) => g.here && g.floors.some((f) => f.floor === g.here!.floor)) ??
  guides[0] ??
  null;

/** The 현위치 pin on this floor — only on the kiosk's own floor, and only once its spot is set. */
export const herePin = (guide: LotteFloorGuide, floor: string): { x: number; y: number } | null =>
  guide.here && guide.here.floor === floor && guide.here.x != null && guide.here.y != null
    ? { x: guide.here.x, y: guide.here.y }
    : null;

const norm = (s: string): string => s.toLowerCase().replace(/[\s·.\-_/&()]/g, '');

export type SearchHit =
  | { kind: 'category'; code: string }
  | { kind: 'label'; building: LotteFloorBuilding; floor: string; label: LotteFloorLabel }
  | { kind: 'none' };

/**
 * The top search: a category chip's name or a facility name ('화장실', 'ATM') lights that category
 * up; otherwise the best name match — exact before partial, this building before the others,
 * this floor before the rest.
 */
export function searchFloorGuide(
  guides: readonly LotteFloorGuide[],
  query: string,
  here: { building: LotteFloorBuilding; floor: string },
): SearchHit {
  const q = norm(query);
  if (!q) return { kind: 'none' };
  const chip = CATEGORIES.find((c) => norm(c.name.ko) === q || norm(c.name.en) === q);
  if (chip) return { kind: 'category', code: chip.code };
  const facility = guides
    .flatMap((g) => g.floors.flatMap((f) => f.pins))
    .find((p) => p.category && p.size != null && (norm(p.name.kr) === q || norm(p.name.en) === q));
  if (facility?.category) return { kind: 'category', code: facility.category };

  let best: { score: number; hit: SearchHit } | null = null;
  for (const g of guides) {
    for (const f of g.floors) {
      for (const label of f.labels) {
        const names = [norm(label.name.kr), norm(label.name.en)];
        const exact = names.includes(q);
        if (!exact && !names.some((n) => n.includes(q))) continue;
        const score =
          (exact ? 100 : 0) +
          (g.building === here.building ? 10 : 0) +
          (f.floor === here.floor ? 1 : 0);
        if (!best || score > best.score)
          best = { score, hit: { kind: 'label', building: g.building, floor: f.floor, label } };
      }
    }
  }
  return best?.hit ?? { kind: 'none' };
}

/* ── Loading ─────────────────────────────────────────────────────────────────────────────── */

interface FloorGuideState {
  /** null until the server has answered once (the screen says it is loading / not ready). */
  guides: LotteFloorGuide[] | null;
  loaded: boolean;
}

export const useFloorGuideData = create<FloorGuideState>(() => ({ guides: null, loaded: false }));

/**
 * Decode every plan once so a floor change draws at once — the first answer can still point at
 * the remote SVGs while main mirrors them, and a 1~2 s blank card read as a broken floor.
 */
const preloaded = new Set<string>();
function preload(guides: readonly LotteFloorGuide[]): void {
  for (const url of guides.flatMap((g) => g.floors.map((f) => f.mapUrl))) {
    if (preloaded.has(url)) continue;
    preloaded.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }
}

/** Ask main for the plans when the screen opens; it caches, so re-opening costs nothing. */
export function useFloorGuides(): FloorGuideState {
  useEffect(() => {
    const get = window.api?.lotte?.getFloorGuide;
    if (!get) {
      useFloorGuideData.setState({ loaded: true });
      return;
    }
    let alive = true;
    void get().then((r) => {
      if (!alive) return;
      if (isOk(r) && r.value) {
        useFloorGuideData.setState({ guides: r.value, loaded: true });
        preload(r.value);
      } else useFloorGuideData.setState({ loaded: true });
    });
    return () => {
      alive = false;
    };
  }, []);
  return useFloorGuideData();
}

/* ── What the visitor picked — kept across a trip to a shop's 상세 and back ─────────────────── */

export type FloorSelection = { kind: 'label'; id: string } | { kind: 'pin'; index: number } | null;

interface FloorGuideUi {
  building: LotteFloorBuilding | null;
  floor: string | null;
  category: string | null;
  selected: FloorSelection;
  /** Set by the search when nothing matched — the info card says so. */
  missed: string | null;
  /**
   * Start fresh on a building (null = the server's first, the kiosk's own) with a chip on or off —
   * 건물 상세's 층별안내 opens one building plain, the home's 화장실 opens the kiosk's with 화장실 marked.
   */
  open: (building: LotteFloorBuilding | null, category?: string | null) => void;
}

export const useFloorGuideUi = create<FloorGuideUi>((set) => ({
  building: null,
  floor: null,
  category: null,
  selected: null,
  missed: null,
  open: (building, category = null) =>
    set({ building, floor: null, category, selected: null, missed: null }),
}));
