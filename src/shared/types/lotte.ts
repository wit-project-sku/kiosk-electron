/**
 * 롯데 kiosk (W012~W014) live data — the three kiosk endpoints only the 롯데 venues call. Each is
 * keyed by the kiosk number (11 · 12 · 13), not the content region, exactly as the API asks.
 *
 *   GET /api/cinema/showtimes?kioskId=   오늘 남은 상영 (server caches 1 min)
 *   GET /api/stories?kioskId=            승인된 오늘의 사연 (7 days, ≤ 30)
 *   GET /api/movie-share/summary         영화 나눔 누적 편수 (all sites together)
 *   GET /api/lotte/floor-guide?kioskId=  층별안내 도면
 *   GET /api/lotte/buildings?kioskId=    건물별 핫스팟 (건물 상세의 지금 가장 인기있는 곳은?)
 *   GET /api/lotte/events?kioskId=       롯데 이벤트 목록 (진행 중·예정, 관리자 웹 [건물 이벤트])
 *   GET /api/lotte/events/{id}?kioskId=  롯데 이벤트 상세
 */
import type { Attraction } from './attraction';
import type { EventDetail } from './events';

export interface LotteShowing {
  /** KST local ISO without offset, '2026-11-18T16:00:00'. */
  startAt: string;
  endAt: string;
  screenName: string;
  /** null when 롯데시네마 does not send seat counts. */
  seatsLeft: number | null;
  seatsTotal: number | null;
}

export interface LotteMovie {
  title: string;
  /** '12' · '15' · '19' · 'ALL' — null when 롯데시네마 does not send one. */
  rating: string | null;
  runtimeMin: number | null;
  posterUrl: string | null;
  showings: LotteShowing[];
}

/**
 * 롯데 '뭐하지' 코스 추천 — `POST /api/lotte/courses/recommend` (stage Swagger 2026-12-22): 롯데 추천
 * 코스 (RECOMMENDED), 나만의 코스 without a film (CUSTOM), and with one (MOVIE).
 */
export type LotteCourseMode = 'RECOMMENDED' | 'CUSTOM' | 'MOVIE';
export type LotteCourseDuration = '0-1' | '1-2' | '2-3' | '3+';
export type LotteCourseWhen = 'BEFORE' | 'AFTER' | 'BOTH';

export interface LotteCourseRequest {
  mode: LotteCourseMode;
  numberOfPeople: number;
  /** RECOMMENDED · CUSTOM. */
  duration?: LotteCourseDuration;
  /** 즐길 거리 in the order picked (CUSTOM · MOVIE), the 롯데 sheet's names. */
  interests?: string[];
  /** MOVIE: 둘러볼 때. */
  when?: LotteCourseWhen;
  /** MOVIE: the session picked, as GET /api/cinema/showtimes gave it. */
  showing?: { movieTitle: string; startAt: string; screenName: string };
  /** 다시 짜기: the shopIds of the course on screen, so the server picks other shops. */
  excludeShopIds?: number[];
}

export interface LotteCourseStop {
  kind: 'HERE' | 'PLACE' | 'ENTER' | 'MOVIE';
  /** PLACE only. */
  shopId: number | null;
  /** Korean, PLACE only — the screen puts the shop's own 8-language name on it by `shopId`. */
  name: string;
  secondCategory: string | null;
  floor: string | null;
  interest: string | null;
  /** HH:mm */
  arriveAt: string;
  leaveAt: string;
  stayMinutes: number;
  moveMinutes: number;
  moveMeters: number;
}

export interface LotteCoursePlan {
  available: boolean;
  reason: string | null;
  totalMinutes: number;
  totalMeters: number;
  unmetInterests: string[];
  /** MOVIE: a half the visitor wanted that got no place. */
  noPlaceBefore: boolean;
  noPlaceAfter: boolean;
  /** First row is always HERE. */
  stops: LotteCourseStop[];
}

/**
 * One 즐길 거리 tile's state — `GET /api/lotte/courses/interests` (stage Swagger 2026-12-18): whether
 * this kiosk has a shop for it open now. `interest` is the 롯데 sheet's name, sent back as is.
 */
export interface LotteCourseInterest {
  interest: string;
  /** false: no shop, or every one closed now — the tile is dimmed and cannot be picked. */
  enabled: boolean;
}

export interface LotteShowtimes {
  cinemaName: string;
  /** Business date, KST. */
  date: string;
  /** When the server last got these from 롯데시네마 (stale on an upstream failure). */
  fetchedAt: string;
  /** Only sessions still to start; a film with none left is dropped. Empty = 오늘 상영 끝. */
  movies: LotteMovie[];
}

export type LotteStoryType = 'TEXT' | 'PHOTO' | 'VIDEO';

export interface LotteStory {
  id: number;
  type: LotteStoryType;
  title: string;
  body: string | null;
  /** Photo (webp) or video (mp4); null for a text story. */
  mediaUrl: string | null;
  durationSeconds: number | null;
  /** The sender's app nickname (masked, or '여행자'). */
  displayName: string;
  /** KST, '2026-11-18T10:21:00'. */
  approvedAt: string;
}

export interface LotteMovieShareSummary {
  totalSharedCount: number;
}

/* ── 층별안내 — GET /api/lotte/floor-guide?kioskId= (Figma 도면 25:2825) ───────────────────── */

/** The 롯데 buildings with floor plans, in the kiosk's 건물 단추 order. */
export type LotteFloorBuilding =
  | 'WORLD_MALL'
  | 'LOTTE_TOWER'
  | 'DEPT_JAMSIL'
  | 'LOTTE_WORLD'
  | 'DEPT_CHEONGNYANGNI'
  | 'DEPT_KONDAE'
  | 'CINEMA_HONGDAE';

/**
 * A plan name in the shop table's 8 language columns (kr·en always; the rest since 2026-12-22 and
 * possibly absent on an older server — the screen falls back to the English, see floorText).
 */
export interface LotteFloorText {
  kr: string;
  en: string;
  jp?: string | null;
  ch?: string | null;
  vn?: string | null;
  id?: string | null;
  th?: string | null;
  ru?: string | null;
}

/** A name drawn on the plan. Coordinates are ratios (0~1) of the plan's width / height. */
export interface LotteFloorLabel {
  id: string;
  /** shop · food · popup · rest · zone · closed · mark · place */
  kind: string;
  x: number;
  y: number;
  /** The cell [left, top, right, bottom] — the touch target and the English wrap width. */
  box: readonly [number, number, number, number] | null;
  /** Korean type size as a ratio of the drawn plan width. */
  size: number;
  /** Drawn only once zoomed in. */
  zoomOnly: boolean;
  name: LotteFloorText;
  /** The Korean name with the plan's own line breaks (\n). */
  krText: string;
  /** shops/v2 `no` when the cell is a shop. */
  shopNo: string | null;
  /**
   * The cell's own outline — the plan's `<path id>` for this label (M/L/Z in the plan's
   * width × height units), so a picked store turns red in its shape, not its box. Set once the
   * plan is mirrored on disk (LotteService); absent before that, and the box stands in.
   */
  shape?: string;
}

/** A facility icon, shop or food spot. A category chip shows only its own pins. */
export interface LotteFloorPin {
  /** RESTROOM · ELEVATOR · ESCALATOR · INFO · NURSING · LOCKER · ATM · TAX_REFUND · FOOD ·
   *  SHOPPING (롯데월드: ATTRACTION · FOOD · GIFT); null for facilities with no chip. */
  category: string | null;
  /** The icon (restroom · accessible · elevator …) or the cell kind (shop · food). */
  type: string;
  number: number | null;
  x: number;
  y: number;
  /** Icon size as a ratio of the plan width (icons only). */
  size: number | null;
  labelId: string | null;
  shopNo: string | null;
  name: LotteFloorText;
}

export interface LotteFloorMap {
  /** B2F · B1F · 1F … (롯데월드 MAGIC = 매직아일랜드). */
  floor: string;
  /** The plan with no lettering — a local media:// copy once cached. */
  mapUrl: string;
  width: number;
  height: number;
  labels: LotteFloorLabel[];
  pins: LotteFloorPin[];
}

/** Where this kiosk stands — on its own building only (V255). */
export interface LotteFloorHere {
  /** The floor it is on, as floors[].floor spells it — the 층별안내 opens here. */
  floor: string;
  /** The 현위치 pin on that floor's plan (0–1 ratios). Null while the spot is undecided or the
   *  floor has no plan — then only the floor is marked. */
  x: number | null;
  y: number | null;
}

export interface LotteFloorGuide {
  building: LotteFloorBuilding;
  /** Bottom floor first. */
  floors: LotteFloorMap[];
  /** This kiosk's 현위치 when it stands in this building, else null. */
  here: LotteFloorHere | null;
}

/**
 * GET /api/lotte/buildings — one building's 핫스팟, the 건물 상세's 지금 가장 인기있는 곳은? cards.
 * Only the hotspots are read so far; the rest of the payload (소개 · 층별 시설) is not.
 */
export interface LotteBuildingHotspots {
  building: LotteFloorBuilding;
  /** '여기는 롯데' sights rows of the building's area, in the server's order (= the shop shape). */
  hotspots: Attraction[];
}

/** 롯데 이벤트's chips. ETC = everything but 공연·전시 (축제·교육/체험 too) — the server's rule. */
export type LotteEventCategory = 'ALL' | 'SHOW' | 'EXHIBITION' | 'ETC';

/** GET /api/lotte/events — one row; the other kiosks' event row plus 롯데's `kind`. */
export interface LotteEvent {
  eventId: number;
  title: string;
  /** The building's name when the admin left it empty (server fills it). */
  location: string;
  startDate: string | null;
  endDate: string | null;
  /** SHOW · EXHIBITION · FESTIVAL · EDUEXP · … (raw). */
  eventCategory: string;
  /** Absolute image url, '' when the event has none. */
  mainImage: string;
  /** 롯데 종류 (e.g. MAIN_EVENT), null when absent. */
  kind: string | null;
}

/** GET /api/lotte/events/{id} — the shared event detail record (EventDetailScreen) plus `kind`. */
export type LotteEventDetail = EventDetail & { kind: string | null };
