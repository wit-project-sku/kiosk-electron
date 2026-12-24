import { readFileSync } from 'node:fs';
import { createLogger } from '@main/core/logger';
import { witteriaApiBase } from '@main/core/apiBase';
import { STORY_KIOSK_NUMS } from '@shared/config/stories';
import type {
  LotteBuildingHotspots,
  LotteCourseInterest,
  LotteCoursePlan,
  LotteCourseRequest,
  LotteCourseStop,
  LotteEvent,
  LotteEventCategory,
  LotteEventDetail,
  LotteFloorBuilding,
  LotteFloorGuide,
  LotteFloorHere,
  LotteFloorLabel,
  LotteFloorMap,
  LotteFloorPin,
  LotteFloorText,
  LotteMovie,
  LotteMovieShareSummary,
  LotteShowing,
  LotteShowtimes,
  LotteStory,
  LotteStoryType,
} from '@shared/types/lotte';
import type { KioskService } from './KioskService';
import type { RemoteImageCache } from './RemoteImageCache';
import { normalizeShops } from './normalizeShop';
import type { Attraction } from '@shared/types/attraction';
import { decodeEntities } from './EventsService';

const log = createLogger('lotte-service');
/** Give up on a slow/offline network rather than hold a screen. */
const REQUEST_TIMEOUT_MS = 8000;
/** The server caches showtimes for a minute; asking more often only re-reads the same value. */
const SHOWTIMES_MIN_REFETCH_MS = 60 * 1000;
/**
 * The kiosk numbers the 롯데 endpoints accept — anything else is a 400 (CINEMA4001 / STORY4002 /
 * LOTTEBUILDING4001). 12 월드몰 · 13 청량리 since V224 (stage Swagger and calls, 2026-12-01; 11 is
 * now 유산본부 and answers 400). 14 is 홍대입구 since the 2026-12-11 renumber (V254: it was 15, and
 * 건대스타시티 left 14 for 203, not installed).
 */
const LOTTE_KIOSKS = new Set([12, 13, 14]);
/** Floor plans change with a store's layout, not by the minute. */
const FLOOR_GUIDE_MIN_REFETCH_MS = 30 * 60 * 1000;
/** 핫스팟 are picked in the admin, not live — a few changes a day at most. */
const BUILDINGS_MIN_REFETCH_MS = 10 * 60 * 1000;
const FLOOR_BUILDINGS: readonly LotteFloorBuilding[] = [
  'WORLD_MALL',
  'LOTTE_TOWER',
  'DEPT_JAMSIL',
  'LOTTE_WORLD',
  'DEPT_CHEONGNYANGNI',
  'DEPT_KONDAE',
  'CINEMA_HONGDAE',
];

interface ApiEnvelope {
  success?: boolean;
  code?: number | string;
  data?: unknown;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
const numOrNull = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;
const rec = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

function normalizeShowing(raw: unknown): LotteShowing | null {
  const r = rec(raw);
  if (!r || !str(r['startAt'])) return null;
  return {
    startAt: str(r['startAt']),
    endAt: str(r['endAt']),
    screenName: str(r['screenName']),
    seatsLeft: numOrNull(r['seatsLeft']),
    seatsTotal: numOrNull(r['seatsTotal']),
  };
}

function normalizeMovie(raw: unknown): LotteMovie | null {
  const r = rec(raw);
  if (!r || !str(r['movieTitle'])) return null;
  const showings = Array.isArray(r['showings'])
    ? r['showings'].map(normalizeShowing).filter((s): s is LotteShowing => s !== null)
    : [];
  if (showings.length === 0) return null;
  return {
    title: str(r['movieTitle']),
    rating: strOrNull(r['rating']),
    runtimeMin: numOrNull(r['runningMinutes']),
    posterUrl: strOrNull(r['posterUrl']),
    showings,
  };
}

const STOP_KINDS: readonly LotteCourseStop['kind'][] = ['HERE', 'PLACE', 'ENTER', 'MOVIE'];
const HM = /^\d{2}:\d{2}$/;

function normalizeCourseStop(raw: unknown): LotteCourseStop | null {
  const r = rec(raw);
  const kind = r ? STOP_KINDS.find((k) => k === r['kind']) : undefined;
  if (!r || !kind || !HM.test(str(r['arriveAt']))) return null;
  const shopId = numOrNull(r['shopId']);
  if (kind === 'PLACE' && shopId === null) return null;
  const arriveAt = str(r['arriveAt']);
  return {
    kind,
    shopId,
    name: str(r['name']),
    secondCategory: strOrNull(r['secondCategory']),
    floor: strOrNull(r['floor']),
    interest: strOrNull(r['interest']),
    arriveAt,
    leaveAt: HM.test(str(r['leaveAt'])) ? str(r['leaveAt']) : arriveAt,
    stayMinutes: numOrNull(r['stayMinutes']) ?? 0,
    moveMinutes: numOrNull(r['moveMinutes']) ?? 0,
    moveMeters: numOrNull(r['moveMeters']) ?? 0,
  };
}

/** The course answer, or null when it is not one (the screen then says it could not make one). */
export function normalizeCoursePlan(raw: unknown): LotteCoursePlan | null {
  const r = rec(raw);
  if (!r || !Array.isArray(r['stops'])) return null;
  const stops = r['stops'].map(normalizeCourseStop).filter((s): s is LotteCourseStop => s !== null);
  if (stops[0]?.kind !== 'HERE') return null;
  return {
    available: r['available'] !== false,
    reason: strOrNull(r['reason']),
    totalMinutes: numOrNull(r['totalMinutes']) ?? 0,
    totalMeters: numOrNull(r['totalMeters']) ?? 0,
    unmetInterests: Array.isArray(r['unmetInterests'])
      ? r['unmetInterests'].filter((v): v is string => typeof v === 'string')
      : [],
    noPlaceBefore: r['noPlaceBefore'] === true,
    noPlaceAfter: r['noPlaceAfter'] === true,
    stops,
  };
}

const STORY_TYPES: readonly LotteStoryType[] = ['TEXT', 'PHOTO', 'VIDEO'];

function normalizeStory(raw: unknown): LotteStory | null {
  const r = rec(raw);
  const id = r ? numOrNull(r['id']) : null;
  if (!r || id === null) return null;
  const type = STORY_TYPES.find((t) => t === r['type']) ?? 'TEXT';
  return {
    id,
    type,
    title: str(r['title']),
    body: strOrNull(r['body']),
    mediaUrl: strOrNull(r['mediaUrl']),
    durationSeconds: numOrNull(r['durationSeconds']),
    displayName: str(r['displayName']) || '여행자',
    approvedAt: str(r['approvedAt']),
  };
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** The 6 languages the plan names carry since 2026-12-22 — absent on an older server. */
const FLOOR_TEXT_EXTRA = ['jp', 'ch', 'vn', 'id', 'th', 'ru'] as const;

function normalizeText(raw: unknown): LotteFloorText {
  const r = rec(raw);
  const kr = r ? str(r['kr']) : '';
  const out: LotteFloorText = { kr, en: (r ? str(r['en']) : '') || kr };
  for (const l of FLOOR_TEXT_EXTRA) {
    const v = r ? str(r[l]) : '';
    if (v) out[l] = v;
  }
  return out;
}

function normalizeBox(raw: unknown): LotteFloorLabel['box'] {
  if (!Array.isArray(raw) || raw.length !== 4 || !raw.every((v) => typeof v === 'number')) return null;
  const [l, t, r, b] = raw as [number, number, number, number];
  return [l, t, r, b] as const;
}

function normalizeLabel(raw: unknown): LotteFloorLabel | null {
  const r = rec(raw);
  if (!r || !str(r['id'])) return null;
  const name = normalizeText(r['name']);
  return {
    id: str(r['id']),
    kind: str(r['kind']) || 'shop',
    x: num(r['x']),
    y: num(r['y']),
    box: normalizeBox(r['box']),
    size: num(r['size']),
    zoomOnly: r['zoomOnly'] === true,
    name,
    krText: str(r['krText']) || name.kr,
    shopNo: strOrNull(r['shopNo']),
  };
}

function normalizePin(raw: unknown): LotteFloorPin | null {
  const r = rec(raw);
  if (!r) return null;
  return {
    category: strOrNull(r['category']),
    type: str(r['type']),
    number: numOrNull(r['number']),
    x: num(r['x']),
    y: num(r['y']),
    size: numOrNull(r['size']),
    labelId: strOrNull(r['labelId']),
    shopNo: strOrNull(r['shopNo']),
    name: normalizeText(r['name']),
  };
}

function normalizeFloor(raw: unknown): LotteFloorMap | null {
  const r = rec(raw);
  if (!r || !str(r['floor']) || !str(r['mapUrl'])) return null;
  const width = num(r['width']);
  const height = num(r['height']);
  if (width <= 0 || height <= 0) return null;
  return {
    floor: str(r['floor']),
    mapUrl: str(r['mapUrl']),
    width,
    height,
    labels: Array.isArray(r['labels'])
      ? r['labels'].map(normalizeLabel).filter((l): l is LotteFloorLabel => l !== null)
      : [],
    pins: Array.isArray(r['pins'])
      ? r['pins'].map(normalizePin).filter((p): p is LotteFloorPin => p !== null)
      : [],
  };
}

function normalizeGuide(raw: unknown): LotteFloorGuide | null {
  const r = rec(raw);
  const building = FLOOR_BUILDINGS.find((b) => b === r?.['building']);
  if (!r || !building) return null;
  const floors = Array.isArray(r['floors'])
    ? r['floors'].map(normalizeFloor).filter((f): f is LotteFloorMap => f !== null)
    : [];
  return { building, floors, here: normalizeHere(r['here']) };
}

/** here {floor, x, y} → the 현위치; a pin needs both ratios inside the plan. */
function normalizeHere(raw: unknown): LotteFloorHere | null {
  const r = rec(raw);
  if (!r || !str(r['floor'])) return null;
  const x = numOrNull(r['x']);
  const y = numOrNull(r['y']);
  const pinned = x !== null && y !== null && x >= 0 && x <= 1 && y >= 0 && y <= 1;
  return { floor: str(r['floor']), x: pinned ? x : null, y: pinned ? y : null };
}

/**
 * A plan's cell outlines, by id. Every 층별안내 SVG draws each cell as a top-level
 * `<path id="1F-001" d="M… L… Z" …>` whose id is the label's (월드몰 · 청량리 · 건대, all 56 plans
 * on stage, 2026-12-10); 롯데월드's plans have no cells and yield none.
 */
export function cellShapesOf(svg: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of svg.matchAll(/<path\b([^>]*)>/g)) {
    const attrs = m[1] ?? '';
    const id = /\sid="([^"]+)"/.exec(attrs)?.[1];
    const d = /\sd="([^"]+)"/.exec(attrs)?.[1];
    if (id && d) out[id] = d;
  }
  return out;
}

/** One /api/lotte/buildings entry → its building code and 핫스팟 (the sights row shape). */
function normalizeBuildingHotspots(raw: unknown): LotteBuildingHotspots | null {
  const r = rec(raw);
  const building = FLOOR_BUILDINGS.find((b) => b === r?.['building']);
  if (!r || !building) return null;
  const rows = Array.isArray(r['hotspots']) ? (r['hotspots'] as unknown[]) : [];
  const { shops } = normalizeShops(rows, `lotte-buildings:${building}`);
  return { building, hotspots: shops as Attraction[] };
}

/** An event picture as an absolute url ('' when none) — stage already sends absolute ones. */
const eventImage = (v: unknown): string => {
  const u = str(v).trim();
  if (!u) return '';
  return /^https?:\/\//i.test(u) ? u : `${witteriaApiBase()}/${u.replace(/^\/+/, '')}`;
};
const text = (v: unknown): string => decodeEntities(str(v));
const textOrNull = (v: unknown): string | null => {
  const t = strOrNull(v);
  return t === null ? null : decodeEntities(t);
};

/** GET /api/lotte/events row; a row with no id is dropped. */
export function normalizeLotteEvent(raw: unknown): LotteEvent | null {
  const r = rec(raw);
  const id = r ? numOrNull(r['eventId']) : null;
  if (!r || id === null) return null;
  return {
    eventId: id,
    title: text(r['title']),
    location: text(r['location']),
    startDate: strOrNull(r['startDate']),
    endDate: strOrNull(r['endDate']),
    eventCategory: str(r['eventCategory']),
    mainImage: eventImage(r['mainImage']),
    kind: strOrNull(r['kind']),
  };
}

/** GET /api/lotte/events/{id} as the shared event detail's record. */
export function normalizeLotteEventDetail(raw: unknown): LotteEventDetail | null {
  const r = rec(raw);
  const id = r ? numOrNull(r['eventId']) : null;
  if (!r || id === null) return null;
  return {
    eventId: id,
    title: text(r['title']),
    location: text(r['location']),
    startDate: strOrNull(r['startDate']),
    endDate: strOrNull(r['endDate']),
    eventTime: textOrNull(r['eventTime']),
    eventCategory: str(r['eventCategory']),
    orgName: textOrNull(r['orgName']),
    recruitTarget: textOrNull(r['recruitTarget']),
    price: textOrNull(r['price']),
    inquiry: textOrNull(r['inquiry']),
    description: textOrNull(r['description']),
    orgLink: strOrNull(r['orgLink']),
    mainImage: eventImage(r['mainImage']),
    latitude: numOrNull(r['latitude']),
    longitude: numOrNull(r['longitude']),
    isFree: typeof r['isFree'] === 'boolean' ? r['isFree'] : null,
    kind: strOrNull(r['kind']),
  };
}

/**
 * The 롯데-only kiosk endpoints. The shared content (shops, banners, backgrounds, subtitles …)
 * comes through the region-keyed services like every other kiosk; these three are keyed by the
 * kiosk number instead, as the API defines them.
 *
 * Each call keeps its last good answer and returns it when a refresh fails, so a dropped network
 * leaves the screen as it was. `null` means nothing has arrived yet — the screens show their
 * empty/sample state. Never throws.
 */
export class LotteService {
  private showtimes: LotteShowtimes | null = null;
  private showtimesAt = 0;
  private showtimesKiosk = 0;
  private showtimesInflight: Promise<LotteShowtimes | null> | null = null;
  private stories: LotteStory[] | null = null;
  private storiesKiosk = 0;
  private summary: LotteMovieShareSummary | null = null;
  private floorGuide: LotteFloorGuide[] | null = null;
  private floorGuideAt = 0;
  private floorGuideKiosk = 0;
  private buildings: LotteBuildingHotspots[] | null = null;
  private buildingsAt = 0;
  private buildingsKiosk = 0;
  private buildingsInflight: Promise<LotteBuildingHotspots[] | null> | null = null;
  private floorGuideInflight: Promise<LotteFloorGuide[] | null> | null = null;
  /** Each mirrored plan's cell outlines, read once (a plan's file name carries its content hash). */
  private readonly cellShapes = new Map<string, Record<string, string>>();

  /**
   * @param floorMaps Mirrors the 층별안내 plans (SVG) onto disk so the screen works offline after
   *   the first answer, and hands out the mirrored file so its cell outlines can be read.
   *   Optional so tests and other venues need not build one.
   */
  constructor(
    private readonly kiosk: Pick<KioskService, 'kioskNum'>,
    private readonly floorMaps?: Pick<RemoteImageCache, 'localize' | 'warm'> &
      Partial<Pick<RemoteImageCache, 'localFile'>>,
  ) {}

  /** This machine's 롯데 kiosk number, or null on any other venue (the endpoints would 400). */
  private lotteNum(): number | null {
    const n = this.kiosk.kioskNum();
    return LOTTE_KIOSKS.has(n) ? n : null;
  }

  async getShowtimes(): Promise<LotteShowtimes | null> {
    const n = this.lotteNum();
    if (n === null) return null;
    if (n !== this.showtimesKiosk) {
      // The test rig can switch site; another cinema's sessions must not linger.
      this.showtimes = null;
      this.showtimesKiosk = n;
    }
    if (this.showtimes && Date.now() - this.showtimesAt < SHOWTIMES_MIN_REFETCH_MS) {
      return this.showtimes;
    }
    this.showtimesInflight ??= this.fetchShowtimes(n).finally(() => {
      this.showtimesInflight = null;
    });
    return this.showtimesInflight;
  }

  private async fetchShowtimes(n: number): Promise<LotteShowtimes | null> {
    const data = rec(await this.get(`/api/cinema/showtimes?kioskId=${n}`));
    if (!data) return this.showtimes;
    const movies = Array.isArray(data['movies'])
      ? data['movies'].map(normalizeMovie).filter((m): m is LotteMovie => m !== null)
      : [];
    this.showtimes = {
      cinemaName: str(data['cinemaName']),
      date: str(data['date']),
      fetchedAt: str(data['fetchedAt']),
      movies,
    };
    this.showtimesAt = Date.now();
    return this.showtimes;
  }

  async getStories(): Promise<LotteStory[] | null> {
    const n = this.kiosk.kioskNum();
    if (!STORY_KIOSK_NUMS.has(n)) return null;
    if (n !== this.storiesKiosk) {
      this.stories = null;
      this.storiesKiosk = n;
    }
    const data = await this.get(`/api/stories?kioskId=${n}`);
    if (!Array.isArray(data)) return this.stories;
    this.stories = data.map(normalizeStory).filter((s): s is LotteStory => s !== null);
    return this.stories;
  }

  async getMovieShareSummary(): Promise<LotteMovieShareSummary | null> {
    if (this.lotteNum() === null) return null;
    const data = rec(await this.get('/api/movie-share/summary'));
    const total = data ? numOrNull(data['totalSharedCount']) : null;
    if (total === null) return this.summary;
    this.summary = { totalSharedCount: total };
    return this.summary;
  }

  /**
   * 층별안내 — every building of this kiosk with its floor plans, maps rewritten to the local
   * mirror once cached (the first answer may still carry the remote urls while it warms).
   */
  async getFloorGuide(): Promise<LotteFloorGuide[] | null> {
    const n = this.lotteNum();
    if (n === null) return null;
    if (n !== this.floorGuideKiosk) {
      this.floorGuide = null;
      this.floorGuideKiosk = n;
    }
    if (this.floorGuide && Date.now() - this.floorGuideAt < FLOOR_GUIDE_MIN_REFETCH_MS) {
      return this.localizeMaps(this.floorGuide);
    }
    this.floorGuideInflight ??= this.fetchFloorGuide(n).finally(() => {
      this.floorGuideInflight = null;
    });
    const guide = await this.floorGuideInflight;
    return guide ? this.localizeMaps(guide) : null;
  }

  private async fetchFloorGuide(n: number): Promise<LotteFloorGuide[] | null> {
    const data = await this.get(`/api/lotte/floor-guide?kioskId=${n}`);
    if (!Array.isArray(data)) return this.floorGuide;
    this.floorGuide = data.map(normalizeGuide).filter((g): g is LotteFloorGuide => g !== null);
    this.floorGuideAt = Date.now();
    // Mirror the plans in the background; the next call hands out the local copies.
    void this.floorMaps?.warm(this.floorGuide.flatMap((g) => g.floors.map((f) => f.mapUrl)));
    return this.floorGuide;
  }

  /**
   * 건물 상세's 지금 가장 인기있는 곳은? — each building of this kiosk with its 핫스팟 (sights rows,
   * normalized like the shop catalogue). The last good answer stays when a refresh fails.
   */
  async getBuildings(): Promise<LotteBuildingHotspots[] | null> {
    const n = this.lotteNum();
    if (n === null) return null;
    if (n !== this.buildingsKiosk) {
      this.buildings = null;
      this.buildingsKiosk = n;
    }
    if (this.buildings && Date.now() - this.buildingsAt < BUILDINGS_MIN_REFETCH_MS) return this.buildings;
    this.buildingsInflight ??= this.fetchBuildings(n).finally(() => {
      this.buildingsInflight = null;
    });
    return this.buildingsInflight;
  }

  private async fetchBuildings(n: number): Promise<LotteBuildingHotspots[] | null> {
    const data = await this.get(`/api/lotte/buildings?kioskId=${n}`);
    if (!Array.isArray(data)) return this.buildings;
    this.buildings = data.map(normalizeBuildingHotspots).filter((b): b is LotteBuildingHotspots => b !== null);
    this.buildingsAt = Date.now();
    return this.buildings;
  }

  /**
   * The plans' local copies, and each label's cell outline read from its plan (a picked store
   * turns red in its own shape). A plan not mirrored yet keeps its remote url and no outlines.
   */
  private localizeMaps(guide: LotteFloorGuide[]): LotteFloorGuide[] {
    const maps = this.floorMaps;
    if (!maps) return guide;
    return guide.map((g) => ({
      ...g,
      floors: g.floors.map((f) => {
        const shapes = this.shapesFor(maps.localFile?.(f.mapUrl) ?? null);
        return {
          ...f,
          mapUrl: maps.localize(f.mapUrl),
          labels: shapes ? f.labels.map((l) => (shapes[l.id] ? { ...l, shape: shapes[l.id] } : l)) : f.labels,
        };
      }),
    }));
  }

  private shapesFor(file: string | null): Record<string, string> | null {
    if (!file) return null;
    const known = this.cellShapes.get(file);
    if (known) return known;
    try {
      const shapes = cellShapesOf(readFileSync(file, 'utf8'));
      this.cellShapes.set(file, shapes);
      return shapes;
    } catch (error) {
      log.warn('Could not read a mirrored floor plan', { file, error: String(error) });
      return null;
    }
  }

  /**
   * 롯데 이벤트 for one chip — live per tap, like the other kiosks' events (the list is short and
   * changes in the admin). null when the server could not be reached.
   */
  async getEvents(category: LotteEventCategory): Promise<LotteEvent[] | null> {
    const n = this.lotteNum();
    if (n === null) return null;
    const q = category === 'ALL' ? '' : `&eventCategory=${encodeURIComponent(category)}`;
    const data = await this.get(`/api/lotte/events?kioskId=${n}${q}`);
    if (!Array.isArray(data)) return null;
    return data.map(normalizeLotteEvent).filter((e): e is LotteEvent => e !== null);
  }

  /** One 롯데 이벤트 — null when it is gone (ended, deleted, another site's: 404) or unreachable. */
  async getEventDetail(eventId: number): Promise<LotteEventDetail | null> {
    const n = this.lotteNum();
    if (n === null || !Number.isInteger(eventId)) return null;
    return normalizeLotteEventDetail(await this.get(`/api/lotte/events/${eventId}?kioskId=${n}`));
  }

  /**
   * 뭐하지 코스 — POST /api/lotte/courses/recommend for this kiosk, from the server's own clock
   * (KST). null on a non-롯데 kiosk or any failure; the screen then says it could not make one.
   */
  async recommendCourse(request: LotteCourseRequest): Promise<LotteCoursePlan | null> {
    const n = this.lotteNum();
    if (n === null) return null;
    const { mode } = request;
    const body = {
      kioskId: n,
      mode,
      numberOfPeople: request.numberOfPeople,
      ...(mode !== 'MOVIE' ? { duration: request.duration } : {}),
      ...(mode !== 'RECOMMENDED' ? { interests: (request.interests ?? []).slice(0, 3) } : {}),
      ...(mode === 'MOVIE' ? { when: request.when, showing: request.showing } : {}),
      ...(request.excludeShopIds && request.excludeShopIds.length > 0
        ? { excludeShopIds: request.excludeShopIds }
        : {}),
    };
    return normalizeCoursePlan(await this.send('/api/lotte/courses/recommend', body));
  }

  /**
   * 뭐하지 즐길 거리 — which tiles have a shop open now near this kiosk, in the server's order. Asked
   * each time the custom screen opens (no cache: it follows the hour). null on a non-롯데 kiosk or
   * any failure, and the screen then keeps every tile on.
   */
  async getCourseInterests(): Promise<LotteCourseInterest[] | null> {
    const n = this.lotteNum();
    if (n === null) return null;
    const data = rec(await this.get(`/api/lotte/courses/interests?kioskId=${n}`));
    if (!data || !Array.isArray(data['interests'])) return null;
    const rows = data['interests']
      .map((raw): LotteCourseInterest | null => {
        const r = rec(raw);
        const interest = r ? str(r['interest']).trim() : '';
        // Only an explicit false turns a tile off: a missing flag keeps it on.
        return interest ? { interest, enabled: r!['enabled'] !== false } : null;
      })
      .filter((x): x is LotteCourseInterest => x !== null);
    return rows.length > 0 ? rows : null;
  }

  /** GET the envelope's `data`, or undefined on any failure (logged). */
  private async get(path: string): Promise<unknown> {
    return this.send(path);
  }

  /** GET, or POST `body` as JSON; the envelope's `data`, or undefined on any failure (logged). */
  private async send(path: string, body?: unknown): Promise<unknown> {
    const url = `${witteriaApiBase()}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(
        url,
        body === undefined
          ? { signal: controller.signal }
          : {
              method: 'POST',
              // charset spelled out: the 즐길 거리 are Korean and travel in the body.
              headers: { 'Content-Type': 'application/json; charset=utf-8' },
              body: JSON.stringify(body),
              signal: controller.signal,
            },
      );
      const json = (await res.json().catch(() => null)) as ApiEnvelope | null;
      if (!res.ok || !json?.success) {
        log.warn('롯데 API returned no data', { url, status: res.status, code: json?.code });
        return undefined;
      }
      return json.data;
    } catch (error) {
      log.warn('롯데 API request failed', {
        url,
        error: error instanceof Error ? error.message : String(error),
      });
      return undefined;
    } finally {
      clearTimeout(timer);
    }
  }
}
