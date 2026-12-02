/**
 * 층별안내 data — GET /api/lotte/floor-guide through window.api.lotte.getFloorGuide (LotteService),
 * and the screen's names for buildings, floors and category chips (Figma 도면 25:2825).
 *
 * The API speaks Korean and English only; every other language reads the English.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { isOk } from '@shared/types/result';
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
export const pick = (t: LotteFloorText, lang: FloorLang): string => (lang === 'ko' ? t.kr : t.en || t.kr);
type Copy = { ko: string; en: string };
export const tx = (c: Copy, lang: FloorLang): string => c[lang];

/** Tab and badge names (the 도면 frames' own: '잠실점 4F', '건대스타시티점 1F'). */
const BUILDING_NAME: Record<LotteFloorBuilding, Copy> = {
  WORLD_MALL: { ko: '롯데월드몰', en: 'LOTTE WORLD MALL' },
  LOTTE_TOWER: { ko: '롯데월드타워', en: 'LOTTE WORLD TOWER' },
  DEPT_JAMSIL: { ko: '잠실점', en: 'JAMSIL' },
  LOTTE_WORLD: { ko: '롯데월드', en: 'LOTTE WORLD' },
  DEPT_CHEONGNYANGNI: { ko: '청량리점', en: 'CHEONGNYANGNI' },
  DEPT_KONDAE: { ko: '건대스타시티점', en: 'KONKUK STAR CITY' },
};
export const buildingName = (b: LotteFloorBuilding, lang: FloorLang): string => tx(BUILDING_NAME[b], lang);

/** The floor row's chip: 'B1F' → 'B1' as the frames write basements; 롯데월드's MAGIC → 매직. */
export function floorChip(floor: string, lang: FloorLang): string {
  if (floor === 'MAGIC') return lang === 'ko' ? '매직' : 'MAGIC';
  return /^B\d+F$/.test(floor) ? floor.slice(0, -1) : floor;
}
/** The badge and info card: the chip, except MAGIC → 매직아일랜드. */
export function floorName(floor: string, lang: FloorLang): string {
  if (floor === 'MAGIC') return lang === 'ko' ? '매직아일랜드' : 'MAGIC ISLAND';
  return floorChip(floor, lang);
}

/** The category chips in the frames' order (5 × 2); a building shows the ones its pins carry. */
const CATEGORIES: readonly { code: string; name: Copy }[] = [
  { code: 'RESTROOM', name: { ko: '화장실', en: 'Restrooms' } },
  { code: 'ELEVATOR', name: { ko: '엘리베이터', en: 'Elevators' } },
  { code: 'ESCALATOR', name: { ko: '에스컬레이터', en: 'Escalators' } },
  { code: 'INFO', name: { ko: '안내·분실물', en: 'Info · Lost' } },
  { code: 'NURSING', name: { ko: '유아휴게실', en: 'Nursing room' } },
  { code: 'LOCKER', name: { ko: '물품보관', en: 'Lockers' } },
  { code: 'ATM', name: { ko: 'ATM·환전', en: 'ATM · Exchange' } },
  { code: 'TAX_REFUND', name: { ko: '택스리펀드', en: 'Tax refund' } },
  { code: 'ATTRACTION', name: { ko: '어트랙션', en: 'Attractions' } },
  { code: 'FOOD', name: { ko: '식당·카페', en: 'Food · Cafe' } },
  { code: 'GIFT', name: { ko: '기프트샵', en: 'Gift shops' } },
  { code: 'SHOPPING', name: { ko: '쇼핑', en: 'Shopping' } },
];
const CHIP_LIMIT = 10;

export interface FloorChip {
  code: string;
  label: string;
}

/** The chips this building can light up — categories present on any of its floors, ≤ 10. */
export function buildingChips(guide: LotteFloorGuide, lang: FloorLang): FloorChip[] {
  const present = new Set(guide.floors.flatMap((f) => f.pins.map((p) => p.category)));
  return CATEGORIES.filter((c) => present.has(c.code))
    .slice(0, CHIP_LIMIT)
    .map((c) => ({ code: c.code, label: tx(c.name, lang) }));
}
export const categoryName = (code: string, lang: FloorLang): string => {
  const c = CATEGORIES.find((x) => x.code === code);
  return c ? tx(c.name, lang) : code;
};

/** A category's pins on one floor. */
export const categoryPins = (floor: LotteFloorMap, code: string): LotteFloorPin[] =>
  floor.pins.filter((p) => p.category === code);

/** "화장실 1곳 · 장애인 화장실 1곳" — the floor's pins of a category, grouped by name. */
export function countByName(pins: readonly LotteFloorPin[], lang: FloorLang): string {
  const counts = new Map<string, number>();
  for (const p of pins) {
    const name = pick(p.name, lang) || p.type;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, n]) => (lang === 'ko' ? `${name} ${n}곳` : `${name} ${n}`))
    .join(' · ');
}

/** The default floor: 1F where there is one, else the lowest. */
export const defaultFloor = (guide: LotteFloorGuide): string =>
  guide.floors.find((f) => f.floor === '1F')?.floor ?? guide.floors[0]?.floor ?? '';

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
          (exact ? 100 : 0) + (g.building === here.building ? 10 : 0) + (f.floor === here.floor ? 1 : 0);
        if (!best || score > best.score) best = { score, hit: { kind: 'label', building: g.building, floor: f.floor, label } };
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

export type FloorSelection =
  | { kind: 'label'; id: string }
  | { kind: 'pin'; index: number }
  | null;

interface FloorGuideUi {
  building: LotteFloorBuilding | null;
  floor: string | null;
  category: string | null;
  selected: FloorSelection;
  /** Set by the search when nothing matched — the info card says so. */
  missed: string | null;
  open: (building: LotteFloorBuilding) => void;
}

export const useFloorGuideUi = create<FloorGuideUi>((set) => ({
  building: null,
  floor: null,
  category: null,
  selected: null,
  missed: null,
  open: (building) => set({ building, floor: null, category: null, selected: null, missed: null }),
}));
