/**
 * 뭐하지 코스 — the words and shapes the 롯데 course screens share. The course itself is the
 * server's (`POST /api/lotte/courses/recommend`, all three kinds); there is no planning on the
 * kiosk: when the server cannot be reached the screen says so (as 인사동 · 오색 뭐하지 do).
 * {@link courseFromServer} turns its answer into the rows the result draws.
 */
import type { Shop } from '@shared/types/shop';
import type { KioskId } from '@shared/types/kiosk';
import type { CinemaMovie, CinemaSession } from './lotteSample';
import type { LotteCourseInterest, LotteCoursePlan } from '@shared/types/lotte';
import { LOTTE_EAT, LOTTE_FACILITY, LOTTE_SHOP } from './lotteSample';

export const WHEN_OPTIONS = [
  { id: 'before', label: '영화 보기 전' },
  { id: 'after', label: '영화 본 후' },
  { id: 'both', label: '앞뒤 모두' },
] as const;
export type CourseWhen = (typeof WHEN_OPTIONS)[number]['id'];

/**
 * 즐길 거리 — the 롯데 sheet's AICategory_Lotte rows, in its order. The visitor picks up to
 * {@link MAX_INTERESTS} (as on 인사동's 뭐하지); 영화 is shown as already in the course and is
 * never planned as a stop.
 */
export const INTERESTS = [
  '맛집',
  '카페·디저트',
  '장보기',
  '여성패션',
  '남성패션',
  '패션잡화',
  '뷰티',
  '스포츠',
  '키즈',
  '리빙',
  '영화',
  '문화',
] as const;
export type Interest = (typeof INTERESTS)[number];
export const MAX_INTERESTS = 3;
/** The tile that is the film itself — always in, not counted against the three. */
export const MOVIE_INTEREST: Interest = '영화';

/**
 * The sheet's own rule for each 즐길 거리 (AICategory_Lotte '고르는 기준', build_sheet.py
 * ai_category) — for a row that came without `aiCategoryKr` (the collected fallback list, the
 * sheet's 시설안내 rows).
 */
const INTEREST_RULES: ReadonlyArray<[Interest, string, RegExp]> = [
  ['맛집', LOTTE_EAT, /한식|양식|일식|중식|아시안|캐주얼|식당가/],
  ['카페·디저트', LOTTE_EAT, /카페|디저트|베이커리/],
  ['장보기', LOTTE_EAT, /식품|델리/],
  ['여성패션', LOTTE_SHOP, /여성|컨템|영패션|럭셔리|해외패션/],
  ['남성패션', LOTTE_SHOP, /남성/],
  ['패션잡화', LOTTE_SHOP, /패션잡화/],
  ['뷰티', LOTTE_SHOP, /뷰티|화장품/],
  ['스포츠', LOTTE_SHOP, /스포츠|레저/],
  ['키즈', LOTTE_SHOP, /키즈|아동/],
  ['리빙', LOTTE_SHOP, /라이프|리빙/],
];
const CULTURE_NAME = /아쿠아리움|아레나|갤러리|문화센터|뮤지엄|콘서트/;

/** A row's 즐길 거리: the server's `aiCategoryKr`, else the sheet's rule; null when none. */
export function interestOf(s: Shop): Interest | null {
  const ai = (s.aiCategoryKr ?? '').replace(/^\d+-/, '').trim();
  if ((INTERESTS as readonly string[]).includes(ai)) return ai as Interest;
  if (/시네마|영화/.test(s.shopNameKr)) return null;
  if (s.baseCategoryKr === LOTTE_FACILITY && CULTURE_NAME.test(s.shopNameKr)) return '문화';
  const sec = s.secondCategoryKr ?? '';
  return INTEREST_RULES.find(([, base, re]) => s.baseCategoryKr === base && re.test(sec))?.[0] ?? null;
}

/** Site default hours — for a shop without its own (규칙 카드 7). Minutes from midnight. */
const SITE_HOURS: Record<string, { open: number; close: number }> = {
  W012: { open: 630, close: 1320 },
  W013: { open: 630, close: 1200 },
  W014: { open: 630, close: 1200 }, // 홍대입구: copied from 건대스타시티점 (2026-12-07)
};
/** Where the kiosk stands and where the cinema is. W014's (홍대입구) cinema floor is not in the data yet. */
const SITE_FLOORS: Record<string, { kiosk: string; cinema: string | null }> = {
  W012: { kiosk: '1F', cinema: '5F' },
  W013: { kiosk: '1F', cinema: '7F' },
  W014: { kiosk: '1F', cinema: null }, // 홍대입구: copied from 건대스타시티점 (2026-12-07)
};

export const toMin = (hm: string): number => {
  const [h, m] = hm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
export const toHm = (min: number): string =>
  `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** '10:30~22:00', 'Mon~Sun 10:30-20:00', '10:30~20:00 (금,토,일 …)' → minutes; else the site's. */
export function shopHours(shop: Pick<Shop, 'openTime'>, kioskId: KioskId): { open: number; close: number } {
  const m = /(\d{1,2}:\d{2})\s*[~-]\s*(\d{1,2}:\d{2})/.exec(shop.openTime ?? '');
  if (m) return { open: toMin(m[1]!), close: toMin(m[2]!) };
  return SITE_HOURS[kioskId] ?? SITE_HOURS.W012!;
}

export const siteFloors = (kioskId: KioskId): { kiosk: string; cinema: string | null } =>
  SITE_FLOORS[kioskId] ?? SITE_FLOORS.W012!;

export interface CourseStop {
  kind: 'here' | 'place' | 'enter' | 'movie';
  /** Arrival time, minutes from midnight. */
  at: number;
  floor: string | null;
  name: string;
  /** '카페·디저트 · 40분' / '2관 · 상영 10분 전 도착' / '19:15 ~ 21:17 · 122분' */
  detail: string;
  /** Walk from the previous row. */
  walk?: number;
  /** That walk in metres — only on a course the server planned (its floor-based estimate). */
  walkMeters?: number;
  /** A place's planned stay, minutes. */
  stay?: number;
  shop?: Shop;
  /** On a place when the visitor picked 즐길 거리: the pick it fills, or 'default' when a half
   *  none of the picks fit was filled the usual way. */
  interest?: Interest | 'default';
}

/**
 * The words a course is written in. Korean by default ({@link COURSE_KO}); the screen passes its
 * own for other languages (lotteCopy), so this file stays free of the sheet and the stores.
 */
export interface CourseWords {
  here: string;
  kiosk: string;
  enter: string;
  /** '상영 10분 전 도착' */
  arriveEarly: (min: number) => string;
  /** '40분' */
  minutes: (min: number) => string;
  shopName: (s: Shop) => string;
  /** The shop's category label ('카페·디저트'). */
  category: (s: Shop) => string;
  /** A cinema hall as the feed names it ('6관'). */
  hall: (screen: string) => string;
}

export const COURSE_KO: CourseWords = {
  here: '지금 여기',
  kiosk: '키오스크',
  enter: '상영관 입장',
  arriveEarly: (n) => `상영 ${n}분 전 도착`,
  minutes: (n) => `${n}분`,
  shopName: (s) => s.shopNameKr,
  category: (s) => (s.secondCategoryKr ?? '').replace(/^\d+-/, ''),
  hall: (screen) => screen,
};

export interface Course {
  stops: CourseStop[];
  /** Picked 즐길 거리 the server could not place (its `unmetInterests`). */
  skipped: Interest[];
}

/**
 * A course `POST /api/lotte/courses/recommend` planned, as the rows the result draws — HERE becomes
 * 지금 여기, ENTER · MOVIE the film's two rows (named from `film`), each PLACE a place row carrying this site's shop (for its 8-language name, photo and
 * 상세) by `shopId`. A place whose shop the catalogue does not hold keeps the server's Korean name.
 */
export function courseFromServer(
  plan: LotteCoursePlan,
  shops: readonly Shop[],
  words?: CourseWords,
  /** MOVIE: the film and session picked — ENTER and MOVIE rows come without a name. */
  film?: { movie: Pick<CinemaMovie, 'title'>; session: CinemaSession },
): Course {
  const w = words ?? COURSE_KO;
  const byId = new Map(shops.map((s) => [s.id, s]));
  const stops: CourseStop[] = [];
  for (const x of plan.stops) {
    const at = toMin(x.arriveAt);
    if (x.kind === 'HERE') {
      const floor = x.floor ?? '';
      stops.push({ kind: 'here', at, floor: x.floor, name: w.here, detail: `${w.kiosk} · ${floor}` });
    } else if (x.kind === 'PLACE') {
      const shop = x.shopId != null ? byId.get(x.shopId) : undefined;
      const interest = (INTERESTS as readonly string[]).includes(x.interest ?? '')
        ? (x.interest as Interest)
        : undefined;
      const category = shop ? w.category(shop) : (x.secondCategory ?? '').replace(/^\d+-/, '');
      stops.push({
        kind: 'place',
        at,
        floor: x.floor,
        name: shop ? w.shopName(shop) : x.name,
        detail: `${category} · ${w.minutes(x.stayMinutes)}`,
        walk: x.moveMinutes,
        walkMeters: x.moveMeters,
        stay: x.stayMinutes,
        ...(shop ? { shop } : {}),
        ...(interest ? { interest } : {}),
      });
    } else if (x.kind === 'ENTER' && film) {
      stops.push({
        kind: 'enter',
        at,
        floor: x.floor,
        name: w.enter,
        detail: `${w.hall(film.session.screen)} · ${w.arriveEarly(toMin(film.session.start) - at)}`,
        walk: x.moveMinutes,
        walkMeters: x.moveMeters,
      });
    } else if (x.kind === 'MOVIE' && film) {
      stops.push({
        kind: 'movie',
        at,
        floor: null,
        name: film.movie.title,
        detail: `${x.arriveAt} ~ ${x.leaveAt} · ${w.minutes(x.stayMinutes)}`,
      });
    }
  }
  return {
    stops,
    skipped: plan.unmetInterests.filter((i): i is Interest => (INTERESTS as readonly string[]).includes(i)),
  };
}

/** The custom screen's 즐길 거리 tiles: every interest but 영화 (that is the 영화 볼래요 question). */
const TILE_INTERESTS: readonly Interest[] = INTERESTS.filter((i) => i !== MOVIE_INTEREST);

/**
 * The 즐길 거리 tiles as the server lists them — a name this build does not know is left out (it
 * has no label or plan), and one the server leaves out stays on at the end. No answer: all on.
 */
export function courseTiles(
  server: readonly LotteCourseInterest[] | null,
): Array<{ interest: Interest; off: boolean }> {
  if (!server) return TILE_INTERESTS.map((interest) => ({ interest, off: false }));
  const known = (x: string): x is Interest => (TILE_INTERESTS as readonly string[]).includes(x);
  const out: Array<{ interest: Interest; off: boolean }> = [];
  for (const row of server) {
    if (known(row.interest) && !out.some((t) => t.interest === row.interest)) {
      out.push({ interest: row.interest, off: !row.enabled });
    }
  }
  for (const interest of TILE_INTERESTS) {
    if (!out.some((t) => t.interest === interest)) out.push({ interest, off: false });
  }
  return out;
}
