/**
 * 층별안내 — Figma 도면 (25:2825), screens 01~06 (건대 1F · 월드몰 B1). Opened by a 건물 상세's
 * 층별안내 button with that building picked.
 *
 *   검색        a chip name / facility ('화장실') lights its category; a store name jumps to its
 *               floor and selects it
 *   건물 탭     every building of this kiosk that has plans
 *   층          bottom floor first
 *   분류 칩     the categories this building's pins carry (≤ 10, 5 × 2)
 *   도면 카드   the plan (SVG, no lettering) with the names — and 롯데월드's 번호 핀 — drawn over it, ± zoom, drag to pan,
 *               two fingers to pinch (transformed as one piece until they lift); a chip drops a marker on each of its places (제주
 *               시설안내 style), and a tapped marker, store or icon turns red under the 위치 핀
 *   아래        legend; under a chip, the list of its places (제주 시설안내) — one tapped, only it
 *               stays (a store's card opens 상세)
 *
 * Plans, names and pins come from GET /api/lotte/floor-guide (LotteService; the SVGs mirrored to
 * disk). Coordinates are ratios of the plan, so everything scales with the drawn size.
 */
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { Lang } from '@renderer/lib/i18n';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { shopName, shopSecondCategory, shopOpenTime } from '@renderer/lib/shops';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useDetailStore } from '@renderer/store/detailStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useShopStore } from '@renderer/store/shopStore';
import type { KioskScreenId } from '@shared/types/kiosk';
import type {
  LotteFloorBuilding,
  LotteFloorLabel,
  LotteFloorMap,
  LotteFloorPin,
} from '@shared/types/lotte';
import { FloatingKeyboard } from '../insadong/keyboard/FloatingKeyboard';
import { searchIconProps } from '../insadong/keyboard/searchIcon';
import { HangulComposer } from '../insadong/keyboard/hangul';
import type { KeyAction } from '../insadong/keyboard/VirtualKeyboard';
import { LottePageFrame } from './LottePageFrame';
import { shopDetail } from './lotteDetailItem';
import {
  buildingChips,
  buildingName,
  categoryName,
  categoryPins,
  countByName,
  countLine,
  defaultFloor,
  defaultGuide,
  herePin,
  floorChip,
  floorName,
  floorText,
  isNumberPin,
  namesAtEveryZoom,
  numberPinFill,
  numberPinRadius,
  searchFloorGuide,
  sx,
  useFloorGuides,
  useFloorGuideUi,
  type FloorSelection,
  type SheetCopy,
} from './lotteFloorGuideData';
import { belowModeBar } from './lowReach';
import { lt } from './lotteText';
import { tc } from './lotteCopy';
import s from './LotteFloorGuide.module.css';

/** The plan's window inside the card (Figma 25:3393): 30 in, 53 down, 1760 × 1133. */
const VIEW_W = 1760;
const VIEW_H = 1133;
const ZOOMS = [1, 1.5, 2, 3] as const;
const MAX_ZOOM = 3;
/** Names marked zoomOnly appear from here (at every zoom in the buildings namesAtEveryZoom lists). */
const ZOOM_NAMES = 1.4;
/** A press that moves further than this pans instead of tapping. */
const DRAG_SLOP = 12;
/** Body top 700 + search 150 + 20 — where the keyboard tray opens. */
const KEYBOARD_TOP = 870;
/** The plan card's top on the page (25:3392) — a pick from the list scrolls back to it. */
const PLAN_TOP = 1035;
/** The 위치 핀 (25:3318), drawn at its own size whatever the zoom. */
const PIN_W = 72;
const PIN_H = 96;
/** A 번호 핀's tap target, at least this wide whatever the circle's drawn size. */
const NUMBER_PIN_HIT = 48;

/** 현위치 in the 8 languages — the 제주 시설안내's words (JejuHelp YOU_ARE_HERE); the sheet row wins. */
const HERE_TEXT = {
  ko: '현위치',
  en: 'You are here',
  ja: '現在地',
  zh: '当前位置',
  vi: 'Vị trí hiện tại',
  th: 'ตำแหน่งปัจจุบัน',
  ru: 'Вы здесь',
  id: 'Lokasi Anda',
};

/** The screen's words — the sheet's FloorGuide_* rows (Localization_Lotte), these until a row is there. */
const COPY = {
  title: { key: 'FloorGuide_Title', ko: '층별안내', en: 'Floor Guide' },
  subtitle: {
    key: 'FloorGuide_Subtitle',
    ko: '매장·시설을 찾아 위치를 확인하세요',
    en: 'Find stores and facilities on the map',
  },
  search: {
    key: 'FloorGuide_Search',
    ko: '매장·시설 이름으로 찾기 (예: 나이키, 화장실)',
    en: 'Find a store or facility (e.g. Nike, restroom)',
  },
  hint: {
    key: 'FloorGuide_Hint_Title',
    ko: '매장이나 아이콘을 눌러 보세요',
    en: 'Tap a store or an icon',
  },
  hintSub: {
    key: 'FloorGuide_Hint_Sub',
    ko: '손가락으로 벌리면 확대 · 위 검색으로 바로 찾기',
    en: 'Pinch to zoom · or search above',
  },
  selected: {
    key: 'FloorGuide_Selected_Title',
    ko: '{floor} {category}',
    en: '{floor} {category}',
  },
  tapOne: {
    key: 'FloorGuide_Selected_TapOne',
    ko: '마커나 목록을 누르면 그곳만 보여요',
    en: 'tap a marker or a row to see just that one',
  },
  showAll: { key: 'FloorGuide_ShowAll', ko: '전체 보기', en: 'Show all' },
  none: { key: 'FloorGuide_None', ko: '이 층에는 없어요', en: 'None on this floor' },
  elsewhere: { key: 'FloorGuide_Elsewhere', ko: '{floors}에 있어요', en: 'on {floors}' },
  noMatch: {
    key: 'FloorGuide_NoMatch',
    ko: '‘{query}’을(를) 찾지 못했어요',
    en: 'No match for ‘{query}’',
  },
  details: { key: 'FloorGuide_Detail', ko: '자세히 보기', en: 'Details' },
  loading: {
    key: 'FloorGuide_Loading',
    ko: '층별 안내도를 불러오는 중이에요',
    en: 'Loading the floor plans…',
  },
  notReady: {
    key: 'FloorGuide_NotReady',
    ko: '층별 안내도를 준비 중입니다',
    en: 'Floor plans are on the way',
  },
  /** The 현위치 mark — authored in all 8 languages (as the 제주 시설안내's) until the sheet row is in. */
  here: { key: 'FloorGuide_Here', ko: '현위치', en: 'You are here' },
} as const satisfies Record<string, SheetCopy>;

const LEGEND = [
  { key: 'shop', name: { key: 'FloorGuide_Legend_Shop', ko: '쇼핑', en: 'Shopping' } },
  { key: 'food', name: { key: 'FloorGuide_Legend_Food', ko: '식음료', en: 'Food' } },
  { key: 'rest', name: { key: 'FloorGuide_Legend_Rest', ko: '휴게·서비스', en: 'Rest · Service' } },
  { key: 'closed', name: { key: 'FloorGuide_Legend_Soon', ko: '준비 중', en: 'Coming soon' } },
] as const;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** Chips whose places are stores, not facilities — the card counts them instead of naming each. */
const STORE_CATEGORIES = new Set(['SHOPPING', 'FOOD', 'ATTRACTION', 'GIFT']);

interface Pan {
  x: number;
  y: number;
}

/** One place under a chip: a store's cell (with its pin) or a facility icon. */
interface Place {
  key: string;
  label: LotteFloorLabel | null;
  pin: LotteFloorPin | null;
  select: FloorSelection;
}

/** The stage's top-left inside the window: centred while it fits, else kept covering it. */
function clampPan(pan: Pan, w: number, h: number): Pan {
  return {
    x: w <= VIEW_W ? (VIEW_W - w) / 2 : clamp(pan.x, VIEW_W - w, 0),
    y: h <= VIEW_H ? (VIEW_H - h) / 2 : clamp(pan.y, VIEW_H - h, 0),
  };
}

function LabelText({
  label,
  lang,
  w,
}: {
  label: LotteFloorLabel;
  lang: string;
  w: number;
}): JSX.Element {
  const size = Math.max(10, label.size * w);
  const width = label.box ? (label.box[2] - label.box[0]) * w : undefined;
  const lines = lang === 'ko' ? label.krText.split('\n') : [floorText(label.name, lang)];
  return (
    <>
      {lines.map((line, i) => (
        <span key={i} className={s.labelLine} style={{ fontSize: size, maxWidth: width }}>
          {line}
        </span>
      ))}
    </>
  );
}

export function LotteFloorGuide({
  controller,
  onBack,
  from = 'building',
  title,
  subtitle,
  only,
}: {
  controller: KioskController;
  onBack: () => void;
  /** Show this building alone — a 건물 상세's 층별안내 is that building's, not the whole site's
   *  (W012 has four). Without it every building of the kiosk gets a tab (the home's 화장실). */
  only?: LotteFloorBuilding;
  /** The screen a store's 상세 returns to: 건물 안내, or the home's 화장실. */
  from?: KioskScreenId;
  /** Header lines when this is not 층별안내 itself (the home's 화장실). */
  title?: string;
  subtitle?: string;
}): JSX.Element {
  const rawLang = useLanguageStore((st) => st.currentLanguage);
  /** The screen's words in this language (sheet row, else the authored ko/en). */
  const say = (c: SheetCopy): string => sx(c, rawLang);
  const selectedTitle = (f: string, category: string): string =>
    say(COPY.selected)
      .replace('{floor}', floorName(f, rawLang))
      .replace('{category}', categoryName(category, rawLang));
  const lowReach = useAccessibilityStore((st) => st.lowReach);
  const shops = useShopStore((st) => st.shops);
  const setDetail = useDetailStore((st) => st.setItem);
  const { guides, loaded } = useFloorGuides();
  const ui = useFloorGuideUi();
  const set = useFloorGuideUi.setState;

  /* ── What is on screen ─────────────────────────────────────────────────────────────────── */
  const usable = useMemo(
    () => (guides ?? []).filter((g) => g.floors.length > 0 && (!only || g.building === only)),
    [guides, only],
  );
  const guide = usable.find((g) => g.building === ui.building) ?? defaultGuide(usable);
  const floor: LotteFloorMap | null =
    guide?.floors.find((f) => f.floor === ui.floor) ??
    guide?.floors.find((f) => f.floor === defaultFloor(guide)) ??
    null;
  const chips = useMemo(() => (guide ? buildingChips(guide, rawLang) : []), [guide, rawLang]);
  /** The kiosk's own floor in this building (null elsewhere) and its pin on the floor shown. */
  const hereFloor = guide?.here?.floor ?? null;
  const here = guide && floor ? herePin(guide, floor.floor) : null;
  /** This floor's 번호 핀 radius, as a ratio of the plan's width. */
  const pinRatio = useMemo(() => (floor ? numberPinRadius(floor) : 0), [floor]);

  /** The page under the header — it scrolls as one (pickers, plan, list). */
  const pageRef = useRef<HTMLDivElement>(null);

  /* ── Zoom and pan ─────────────────────────────────────────────────────────────────────── */
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Pan>({ x: 0, y: 0 });
  const fit = floor ? Math.min(VIEW_W / floor.width, VIEW_H / floor.height) : 1;
  const w = floor ? floor.width * fit * zoom : VIEW_W;
  const h = floor ? floor.height * fit * zoom : VIEW_H;
  const at = clampPan(pan, w, h);
  /** The 번호 핀 radius as drawn. */
  const pinR = pinRatio * w;
  /** The view as drawn — or about to be, once a pinch has let go — for the pointer handlers, whose
   *  closures can be a render behind. */
  const viewNow = useRef({ zoom, pan: at });
  viewNow.current = { zoom, pan: at };

  /*
   * A pinch does not lay the plan out again on every move (2026-12-03). That is what it used to
   * do — a new image size, a new font size for every name, a new place for every icon, the whole
   * screen rendered again per finger event — and each piece rounded to the pixel on its own, so
   * the plan shook under two fingers. Now, as 제주 시설안내's map does, the stage is transformed as
   * ONE piece while the fingers are down (`live`, written straight to the element), and the view
   * they reached is laid out once, when they lift. The stage's transform is therefore not in its
   * style prop: this effect owns it, for the settled view and for a pinch a render lands in.
   */
  const stageRef = useRef<HTMLDivElement>(null);
  const live = useRef<{ zoom: number; pan: Pan } | null>(null);
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const l = live.current;
    el.style.transform = l
      ? `translate(${l.pan.x}px, ${l.pan.y}px) scale(${l.zoom / zoom})`
      : `translate(${at.x}px, ${at.y}px)`;
  });
  /** Zoom about `anchor` from wherever the pinch has got to, keeping the plan point under it. */
  const pinchTo = (next: number, anchor: Pan): void => {
    const el = stageRef.current;
    if (!floor || !el) return;
    const cur = live.current ?? viewNow.current;
    const z = clamp(next, 1, MAX_ZOOM);
    const mx = (anchor.x - cur.pan.x) / (fit * cur.zoom);
    const my = (anchor.y - cur.pan.y) / (fit * cur.zoom);
    const p = clampPan(
      { x: anchor.x - mx * fit * z, y: anchor.y - my * fit * z },
      floor.width * fit * z,
      floor.height * fit * z,
    );
    live.current = { zoom: z, pan: p };
    /* The stage is laid out at the rendered `zoom`; the scale makes up the difference. */
    el.style.transform = `translate(${p.x}px, ${p.y}px) scale(${z / zoom})`;
  };
  /** The fingers lifted: lay the plan out at the view they reached (names and icons sharp again). */
  const commitPinch = (): void => {
    const l = live.current;
    if (!l) return;
    live.current = null;
    viewNow.current = l;
    setZoom(l.zoom);
    setPan(l.pan);
  };

  const zoomTo = (next: number, anchor: Pan = { x: VIEW_W / 2, y: VIEW_H / 2 }): void => {
    if (!floor) return;
    const z = clamp(next, 1, MAX_ZOOM);
    const mx = (anchor.x - at.x) / (fit * zoom);
    const my = (anchor.y - at.y) / (fit * zoom);
    setZoom(z);
    setPan(
      clampPan(
        { x: anchor.x - mx * fit * z, y: anchor.y - my * fit * z },
        floor.width * fit * z,
        floor.height * fit * z,
      ),
    );
  };
  const step = (dir: 1 | -1): void => {
    const next =
      dir > 0
        ? ZOOMS.find((z) => z > zoom + 0.01)
        : [...ZOOMS].reverse().find((z) => z < zoom - 0.01);
    zoomTo(next ?? (dir > 0 ? MAX_ZOOM : 1));
  };
  /** Centre a plan point (in drawn px at the current zoom) when zoomed in. */
  const centreOn = (px: number, py: number): void => {
    if (zoom <= 1) return;
    setPan(clampPan({ x: VIEW_W / 2 - px, y: VIEW_H / 2 - py }, w, h));
  };

  /* Pointer gestures on the window: one finger pans past DRAG_SLOP, two pinch. */
  const viewRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Pan>());
  const gesture = useRef<{
    start: Pan;
    pan: Pan;
    dist: number;
    zoom: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const toView = (e: PointerEvent): Pan => {
    const box = viewRef.current!.getBoundingClientRect();
    const k = box.width / VIEW_W || 1;
    return { x: (e.clientX - box.left) / k, y: (e.clientY - box.top) / k };
  };
  const spread = (): number => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const onPointerDown = (e: PointerEvent): void => {
    pointers.current.set(e.pointerId, toView(e));
    /* A fresh touch: a drag that ended off the plan left no click behind to swallow. */
    if (pointers.current.size === 1) suppressClick.current = false;
    const cur = live.current ?? viewNow.current;
    gesture.current = {
      start: toView(e),
      pan: cur.pan,
      dist: spread(),
      zoom: cur.zoom,
      moved: false,
    };
  };
  const onPointerMove = (e: PointerEvent): void => {
    const g = gesture.current;
    if (!g || !pointers.current.has(e.pointerId) || !floor) return;
    const p = toView(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size >= 2 && g.dist > 0) {
      g.moved = true;
      const [a, b] = [...pointers.current.values()];
      pinchTo(g.zoom * (spread() / g.dist), { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 });
      return;
    }
    const dx = p.x - g.start.x;
    const dy = p.y - g.start.y;
    if (!g.moved && Math.hypot(dx, dy) < DRAG_SLOP) return;
    g.moved = true;
    /* Sized by the gesture's own zoom: after a pinch, this can run before its layout has rendered. */
    setPan(
      clampPan(
        { x: g.pan.x + dx, y: g.pan.y + dy },
        floor.width * fit * g.zoom,
        floor.height * fit * g.zoom,
      ),
    );
  };
  /** A finger is gone. Fewer than two left ends the pinch; one left carries on as a drag from there. */
  const release = (pointerId: number): void => {
    if (!pointers.current.delete(pointerId)) return;
    if (gesture.current?.moved) suppressClick.current = true;
    if (pointers.current.size < 2) commitPinch();
    if (pointers.current.size === 0) {
      gesture.current = null;
      return;
    }
    const cur = live.current ?? viewNow.current;
    gesture.current = {
      start: [...pointers.current.values()][0]!,
      pan: cur.pan,
      dist: spread(),
      zoom: cur.zoom,
      moved: true,
    };
  };
  const onPointerUp = (e: PointerEvent): void => release(e.pointerId);
  /* A finger lifted OUTSIDE the plan never sends it a pointerup (no capture is taken, so the
     names and icons stay tappable), and a pointer left behind would turn the next one-finger drag
     into a pinch against a finger that is no longer there. The window sees every up. */
  const releaseRef = useRef(release);
  releaseRef.current = release;
  useEffect(() => {
    const drop = (e: globalThis.PointerEvent): void => releaseRef.current(e.pointerId);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
    return () => {
      window.removeEventListener('pointerup', drop);
      window.removeEventListener('pointercancel', drop);
    };
  }, []);

  /* ── Picking ──────────────────────────────────────────────────────────────────────────── */
  const resetView = (): void => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };
  const pickBuilding = (b: typeof ui.building): void => {
    set({ building: b, floor: null, selected: null, missed: null });
    resetView();
  };
  const pickFloor = (f: string): void => {
    set({ floor: f, selected: null, missed: null });
    resetView();
  };
  /** A chip: on (all its places); tapped again with one picked → back to all; again → off. */
  const pickCategory = (code: string): void => {
    if (ui.category !== code) set({ category: code, selected: null, missed: null });
    else if (ui.selected) set({ selected: null, missed: null });
    else set({ category: null, selected: null, missed: null });
  };

  const labels = floor?.labels ?? [];
  const sel = ui.selected;
  const selectedLabel =
    sel?.kind === 'label' ? (labels.find((l) => l.id === sel.id) ?? null) : null;
  const selectedPin = sel?.kind === 'pin' ? (floor?.pins[sel.index] ?? null) : null;
  const lit = floor && ui.category ? categoryPins(floor, ui.category) : [];
  const shopOf = (no: string | null) => (no ? (shops.find((x) => x.no === no) ?? null) : null);

  /* ── Search ───────────────────────────────────────────────────────────────────────────── */
  const composer = useRef(new HangulComposer());
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const runSearch = (q: string): void => {
    if (!guide || !floor) return;
    const hit = searchFloorGuide(usable, q, { building: guide.building, floor: floor.floor });
    if (hit.kind === 'category') {
      set({ category: hit.code, selected: null, missed: null });
    } else if (hit.kind === 'label') {
      if (hit.building !== guide.building || hit.floor !== floor.floor) resetView();
      set({
        building: hit.building,
        floor: hit.floor,
        category: null,
        selected: { kind: 'label', id: hit.label.id },
        missed: null,
      });
    } else {
      set({ selected: null, missed: q });
    }
  };
  const applyKey = (action: KeyAction): void => {
    const c = composer.current;
    switch (action.type) {
      case 'jamo':
        c.inputJamo(action.value);
        break;
      case 'literal':
        c.inputLiteral(action.value);
        break;
      case 'space':
        c.inputLiteral(' ');
        break;
      case 'backspace':
        c.backspace();
        break;
      case 'enter':
        setSearching(false);
        runSearch(c.value.trim());
        return;
    }
    setQuery(c.value);
  };
  const openSearch = (): void => {
    pageRef.current?.scrollTo({ top: 0 });
    setSearching(true);
  };

  /* ── Places: what a chip marks (markers + the list under the map), or the one picked ────── */
  const hereText = lt(COPY.here.key, rawLang as Lang, HERE_TEXT);
  const place =
    guide && floor
      ? `${buildingName(guide.building, rawLang)} ${floorName(floor.floor, rawLang)}`
      : '';
  /** The map's badge also says when this is the kiosk's own floor (월드타워 5F has no pin to show it). */
  const badge = floor && floor.floor === hereFloor ? `${place} · ${hereText}` : place;
  const placeOfPin = (p: LotteFloorPin, index: number): Place => {
    const label = p.labelId ? (labels.find((l) => l.id === p.labelId) ?? null) : null;
    return label
      ? { key: `l:${label.id}`, label, pin: p, select: { kind: 'label', id: label.id } }
      : { key: `p:${index}`, label: null, pin: p, select: { kind: 'pin', index } };
  };
  const places: Place[] = [];
  for (const p of lit) {
    const pl = placeOfPin(p, floor!.pins.indexOf(p));
    if (!places.some((x) => x.key === pl.key)) places.push(pl);
  }
  const picked: Place | null = selectedLabel
    ? {
        key: `l:${selectedLabel.id}`,
        label: selectedLabel,
        pin: floor?.pins.find((p) => p.labelId === selectedLabel.id) ?? null,
        select: { kind: 'label', id: selectedLabel.id },
      }
    : selectedPin && sel?.kind === 'pin'
      ? placeOfPin(selectedPin, sel.index)
      : null;
  /** All of a chip's places, or only the picked one. */
  const cards = picked ? [picked] : places;
  /**
   * The store whose cell turns red (25:3684 디올 · 25:4612 나이키). Not a 번호 핀's place: 롯데월드
   * has no cells, its name's box is only the lettering, and the 도면 gives it no picked look — the
   * 위치 핀 over its circle and the one card left below say which it is (2026-12-08).
   */
  const redCell =
    selectedLabel?.box && !(picked?.pin && isNumberPin(picked.pin)) ? selectedLabel : null;

  const pickPlace = (pl: Place): void => {
    set({ selected: pl.select, missed: null });
    // Picked from the list far down the page: bring the plan back into view.
    const page = pageRef.current;
    if (page && page.scrollTop > PLAN_TOP)
      page.scrollTo({ top: PLAN_TOP - 40, behavior: 'smooth' });
    const at2 = pl.label ?? pl.pin;
    if (at2) centreOn(at2.x * w, at2.y * h);
  };

  const card = (pl: Place, on: boolean): JSX.Element => {
    const shop = shopOf(pl.label?.shopNo ?? pl.pin?.shopNo ?? null);
    const named = pl.label ?? pl.pin;
    const name = shop
      ? shopName(shop, rawLang as Lang)
      : named
        ? floorText(named.name, rawLang)
        : '';
    const meta1 = [
      place,
      shop ? shopSecondCategory(shop, rawLang as Lang).replace(/^\d+-/, '') : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const meta2 = shop
      ? [shopOpenTime(shop.openTime), shop.tel ?? ''].filter(Boolean).join(' · ')
      : '';
    return (
      <div
        key={pl.key}
        role="button"
        className={`${s.row} ${on ? s.rowOn : ''}`}
        onClick={() => pickPlace(pl)}
      >
        <div className={s.rowText}>
          <span className={s.rowName}>{name}</span>
          {meta1 && <span className={s.rowMeta}>{meta1}</span>}
          {meta2 && <span className={s.rowMeta}>{meta2}</span>}
        </div>
        {on && shop && (
          <button
            type="button"
            className={s.infoButton}
            onClick={(e) => {
              e.stopPropagation();
              setDetail(shopDetail(shop, from, title ?? say(COPY.title), rawLang as Lang));
              controller.navigate('detail', `층별안내-${name}`);
            }}
          >
            {say(COPY.details)}
          </button>
        )}
      </div>
    );
  };

  let bottom: JSX.Element;
  if (cards.length > 0) {
    const count = ui.category
      ? STORE_CATEGORIES.has(ui.category)
        ? countLine(categoryName(ui.category, rawLang), places.length, rawLang)
        : countByName(lit, rawLang)
      : '';
    bottom = (
      <div className={s.list}>
        {ui.category && (
          <div className={s.listHead}>
            <span className={s.listTitle}>{selectedTitle(floor!.floor, ui.category)}</span>
            {picked ? (
              <button
                type="button"
                className={s.listAll}
                onClick={() => set({ selected: null, missed: null })}
              >
                {say(COPY.showAll)}
              </button>
            ) : (
              <span className={s.listSub}>{`${count} — ${say(COPY.tapOne)}`}</span>
            )}
          </div>
        )}
        {cards.map((pl) => card(pl, pl === picked))}
      </div>
    );
  } else if (ui.category && floor) {
    const elsewhere = guide
      ? guide.floors.filter(
          (f) => f.floor !== floor.floor && categoryPins(f, ui.category!).length > 0,
        )
      : [];
    const where = elsewhere.map((f) => floorChip(f.floor, rawLang)).join(' · ');
    bottom = (
      <div className={s.info}>
        <div className={s.infoText}>
          <span className={s.infoTitle}>{selectedTitle(floor.floor, ui.category)}</span>
          <span className={s.infoSub}>
            {say(COPY.none)}
            {where ? ` · ${say(COPY.elsewhere).replace('{floors}', where)}` : ''}
          </span>
        </div>
      </div>
    );
  } else {
    bottom = (
      <div className={s.info}>
        <div className={s.infoText}>
          <span className={s.infoTitle}>
            {ui.missed ? say(COPY.noMatch).replace('{query}', ui.missed) : say(COPY.hint)}
          </span>
          <span className={s.infoSub}>{say(COPY.hintSub)}</span>
        </div>
        <div className={s.legend}>
          {LEGEND.map((l) => (
            <span key={l.key} className={s.legendItem}>
              <span className={`${s.legendDot} ${s[`legend_${l.key}`]}`} />
              {say(l.name)}
            </span>
          ))}
        </div>
      </div>
    );
  }

  /* ── Layout helpers ───────────────────────────────────────────────────────────────────── */
  const tabW = Math.min(565, (1820 - 30 * (usable.length - 1)) / Math.max(1, usable.length));
  const floorW = guide
    ? Math.min(144, (1820 - 8 * (guide.floors.length - 1)) / guide.floors.length)
    : 144;
  const keyboardTop = KEYBOARD_TOP + (lowReach ? belowModeBar() : 0);
  const showZoomNames = zoom >= ZOOM_NAMES || namesAtEveryZoom(guide?.building);

  return (
    <LottePageFrame
      controller={controller}
      title={title ?? say(COPY.title)}
      subtitle={subtitle ?? say(COPY.subtitle)}
      showBanner={false}
      onBack={onBack}
      lowReachModeBar
      lowReachShift={belowModeBar()}
    >
      <div className={`${s.body} ${lowReach ? s.bodyLow : ''}`} lang={rawLang} ref={pageRef}>
        <div className={s.content}>
          {/* 검색 (25:3308 · 25:3313) */}
          <div
            className={`${s.search} ${query ? s.searchOn : ''}`}
            role="button"
            onClick={openSearch}
          >
            <img
              src={lotteIconUrl(query ? 'fg-search-on' : 'fg-search')}
              alt=""
              className={s.searchIcon}
              draggable={false}
              {...searchIconProps(query, applyKey, openSearch)}
            />
            <span className={query ? s.searchValue : s.searchPlaceholder}>
              {query || say(COPY.search)}
              {searching && <span className={s.caret} />}
            </span>
          </div>

          {!guide || !floor ? (
            <div className={s.empty}>{say(loaded ? COPY.notReady : COPY.loading)}</div>
          ) : (
            <>
              {/* 건물 탭 (25:3300 · 25:3302) */}
              <div className={s.tabs}>
                {usable.map((g) => (
                  <button
                    key={g.building}
                    type="button"
                    className={`${s.tab} ${g.building === guide.building ? s.tabOn : ''}`}
                    style={{ width: tabW }}
                    onClick={() => pickBuilding(g.building)}
                  >
                    {buildingName(g.building, rawLang)}
                  </button>
                ))}
              </div>

              {/* 층 (25:3304 · 25:3306) */}
              <div className={s.floors}>
                {guide.floors.map((f) => (
                  <button
                    key={f.floor}
                    type="button"
                    className={`${s.floor} ${f.floor === floor.floor ? s.floorOn : ''} ${
                      floorChip(f.floor, rawLang).length > 3 ? s.floorLong : ''
                    } ${f.floor === hereFloor ? s.floorHere : ''}`}
                    style={{ width: floorW }}
                    aria-label={
                      f.floor === hereFloor
                        ? `${floorChip(f.floor, rawLang)} ${hereText}`
                        : undefined
                    }
                    onClick={() => pickFloor(f.floor)}
                  >
                    {floorChip(f.floor, rawLang)}
                    {f.floor === hereFloor && <span className={s.floorHereDot} aria-hidden />}
                  </button>
                ))}
              </div>

              {/* 분류 칩 (25:3296 · 25:3298) */}
              <div className={s.chips}>
                {chips.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    className={`${s.chip} ${c.code === ui.category ? s.chipOn : ''}`}
                    onClick={() => pickCategory(c.code)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {/* 도면 카드 (25:3392) */}
              <div className={s.card}>
                <div
                  ref={viewRef}
                  className={s.view}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  onClickCapture={(e) => {
                    if (suppressClick.current) {
                      suppressClick.current = false;
                      e.stopPropagation();
                      e.preventDefault();
                    }
                  }}
                >
                  <div ref={stageRef} className={s.stage} style={{ width: w, height: h }}>
                    <img
                      src={floor.mapUrl}
                      alt=""
                      className={s.plan}
                      style={{ width: w, height: h }}
                      draggable={false}
                    />

                    {/* Names, then a tap target over every named cell. */}
                    {labels.map((l) =>
                      (l.zoomOnly && !showZoomNames) || l.id === redCell?.id ? null : (
                        <span
                          key={l.id}
                          className={`${s.label} ${l.kind === 'closed' ? s.labelClosed : ''}`}
                          style={{ left: l.x * w, top: l.y * h }}
                        >
                          <LabelText label={l} lang={rawLang} w={w} />
                        </span>
                      ),
                    )}
                    {labels.map((l) =>
                      l.box ? (
                        <button
                          key={`hit-${l.id}`}
                          type="button"
                          aria-label={floorText(l.name, rawLang)}
                          className={s.hit}
                          style={boxStyle(l.box, w, h)}
                          onClick={() => {
                            set({ selected: { kind: 'label', id: l.id }, missed: null });
                            centreOn(l.x * w, l.y * h);
                          }}
                        />
                      ) : null,
                    )}

                    {/* Every facility icon is a tap target of its own. */}
                    {floor.pins.map((p, index) =>
                      p.size != null ? (
                        <button
                          key={`icon-${index}`}
                          type="button"
                          aria-label={floorText(p.name, rawLang)}
                          className={s.hit}
                          style={iconBox(p.x, p.y, p.size, w, h)}
                          onClick={() => set({ selected: { kind: 'pin', index }, missed: null })}
                        />
                      ) : null,
                    )}

                    {/* 번호 핀 (도면핀/어트랙션 · 푸드 · 기프트) over their names; a tap picks the
                      place, as its name does. */}
                    {floor.pins.map((p, index) => {
                      if (!isNumberPin(p)) return null;
                      const d = pinR * 2;
                      const hit = Math.max(d, NUMBER_PIN_HIT);
                      return (
                        <button
                          key={`num-${index}`}
                          type="button"
                          aria-label={`${p.number} ${floorText(p.name, rawLang)}`}
                          className={s.numPin}
                          style={{ left: p.x * w, top: p.y * h, width: hit, height: hit }}
                          onClick={() => {
                            set({ selected: placeOfPin(p, index).select, missed: null });
                            centreOn(p.x * w, p.y * h);
                          }}
                        >
                          <span
                            className={s.numPinDot}
                            style={{
                              width: d,
                              height: d,
                              borderWidth: (d * 3) / 64,
                              fontSize: (d * 28) / 64,
                              background: numberPinFill(p.category),
                            }}
                          >
                            {p.number}
                          </span>
                        </button>
                      );
                    })}

                    {/* What was picked turns red: a store's cell with its name in white, or a
                      facility icon (a clipped copy of the plan, its dark plate forced to black
                      then lightened over red, so the white glyph stays). A 번호 핀's place
                      does not (redCell). The cell is its own outline on the plan (shape) —
                      its box ran red over the corridor around any cell that is not a
                      rectangle; the box stands in only until the plan is mirrored. */}
                    {redCell?.box &&
                      (redCell.shape ? (
                        <>
                          <svg
                            className={s.cellShape}
                            viewBox={`0 0 ${floor.width} ${floor.height}`}
                            style={{ width: w, height: h }}
                            aria-hidden
                          >
                            <path d={redCell.shape} />
                          </svg>
                          <span
                            className={`${s.label} ${s.labelPicked}`}
                            style={{ left: redCell.x * w, top: redCell.y * h }}
                          >
                            <LabelText label={redCell} lang={rawLang} w={w} />
                          </span>
                        </>
                      ) : (
                        <span className={s.cellPicked} style={boxStyle(redCell.box, w, h)}>
                          <LabelText label={redCell} lang={rawLang} w={w} />
                        </span>
                      ))}
                    {selectedPin?.size != null &&
                      ((): JSX.Element => {
                        const b = iconBox(selectedPin.x, selectedPin.y, selectedPin.size, w, h);
                        return (
                          <span className={s.pinMark} style={b}>
                            <img
                              src={floor.mapUrl}
                              alt=""
                              className={s.pinMarkPlan}
                              style={{ left: -b.left, top: -b.top, width: w, height: h }}
                              draggable={false}
                            />
                          </span>
                        );
                      })()}

                    {/* 현위치 — where the kiosk stands (V255). Still, unlike the 제주 one: no hop. */}
                    {here && (
                      <div className={s.here} style={{ left: here.x * w, top: here.y * h }}>
                        <span className={s.hereRing} aria-hidden />
                        <img
                          src={lotteIconUrl('fg-here')}
                          alt=""
                          className={s.hereIcon}
                          draggable={false}
                        />
                        <span className={s.hereLabel}>{hereText}</span>
                      </div>
                    )}

                    {/* A chip drops a marker on each of its places, as the 제주 시설안내 does;
                      tapping one (or its card below) leaves only that one, red under the 위치 핀. */}
                    {!picked &&
                      places.map((pl, i) => {
                        const tip = markerTip(pl.pin!, pl.label ?? undefined, w, h, pinR);
                        return (
                          <button
                            key={`${ui.category}-${pl.key}`}
                            type="button"
                            aria-label={floorText((pl.label ?? pl.pin!).name, rawLang)}
                            className={s.marker}
                            style={{ left: tip.x, top: tip.y, '--pin-i': i } as CSSProperties}
                            onClick={() => pickPlace(pl)}
                          >
                            <img
                              src={lotteIconUrl('fg-pin')}
                              alt=""
                              className={s.markerImg}
                              draggable={false}
                            />
                          </button>
                        );
                      })}

                    {/* The 위치 핀 on what was picked. */}
                    {(selectedLabel || selectedPin) &&
                      ((): JSX.Element | null => {
                        const tip =
                          picked?.pin && isNumberPin(picked.pin)
                            ? markerTip(picked.pin, undefined, w, h, pinR)
                            : selectedLabel?.box
                              ? {
                                  x: ((selectedLabel.box[0] + selectedLabel.box[2]) / 2) * w,
                                  y: selectedLabel.box[1] * h,
                                }
                              : selectedPin
                                ? markerTip(selectedPin, undefined, w, h, pinR)
                                : null;
                        return tip ? (
                          <img
                            src={lotteIconUrl('fg-pin')}
                            alt=""
                            className={s.locationPin}
                            style={{ left: tip.x - PIN_W / 2, top: tip.y - PIN_H + 12 }}
                            draggable={false}
                          />
                        ) : null;
                      })()}
                  </div>
                </div>

                <span className={s.badge}>{badge}</span>
                <button
                  type="button"
                  className={`${s.zoom} ${s.zoomIn}`}
                  aria-label="+"
                  onClick={() => step(1)}
                >
                  <img src={lotteIconUrl('fg-zoom-in')} alt="" draggable={false} />
                </button>
                <button
                  type="button"
                  className={`${s.zoom} ${s.zoomOut}`}
                  aria-label="−"
                  onClick={() => step(-1)}
                >
                  <img src={lotteIconUrl('fg-zoom-out')} alt="" draggable={false} />
                </button>
              </div>

              {/* 안내 카드 (25:3495) — or, under a chip, the list of its places (제주 시설안내). */}
              {bottom}
            </>
          )}
        </div>
      </div>
      <FloatingKeyboard
        open={searching}
        onKey={applyKey}
        onClose={() => setSearching(false)}
        lang={rawLang}
        top={keyboardTop}
      />
    </LottePageFrame>
  );
}

function boxStyle(
  box: readonly [number, number, number, number],
  w: number,
  h: number,
): CSSProperties {
  return {
    left: box[0] * w,
    top: box[1] * h,
    width: (box[2] - box[0]) * w,
    height: (box[3] - box[1]) * h,
  };
}

/** A facility icon's square on the drawn plan (the pin is its centre, `size` its side). */
function iconBox(
  x: number,
  y: number,
  size: number,
  w: number,
  h: number,
): { left: number; top: number; width: number; height: number } {
  const side = size * w;
  return { left: x * w - side / 2, top: y * h - side / 2, width: side, height: side };
}

/**
 * Where a marker's tip sits: a 번호 핀's top (`r`, its drawn radius — the name is under it), a
 * store's cell top edge, an icon's top edge, else the point.
 */
function markerTip(
  p: LotteFloorPin,
  label: LotteFloorLabel | undefined,
  w: number,
  h: number,
  r: number,
): { x: number; y: number } {
  if (isNumberPin(p)) return { x: p.x * w, y: p.y * h - r };
  if (label?.box) return { x: ((label.box[0] + label.box[2]) / 2) * w, y: label.box[1] * h };
  return { x: p.x * w, y: p.y * h - ((p.size ?? 0) * w) / 2 };
}

/**
 * 홈의 화장실 — the same 층별안내 under the 화장실 header. The home button opens it on the kiosk's
 * own building (the server lists it first) with 화장실 marked (useFloorGuideUi.open), so a store's
 * 상세 opened from here comes back to what was on screen; 뒤로 goes home.
 */
export function LotteRestroomGuide({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLanguageStore((st) => st.currentLanguage) as Lang;
  return (
    <LotteFloorGuide
      controller={controller}
      from="restroom"
      title={lt('MainButton_WC', lang, { ko: '화장실', en: 'Restroom' })}
      subtitle={tc('WC_Subtitle', lang)}
      onBack={() => controller.navigate('home', '홈')}
    />
  );
}
