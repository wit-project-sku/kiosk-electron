/**
 * 영화 전후 코스 (C-01 → C-02) — places to visit before and/or after one 롯데시네마 session.
 *
 * Rules (화면정의서 규칙 카드 7, 2026-11-13):
 *  - 상영 전: from now until 10 minutes before the start (상영관 입장), only places open then.
 *  - 상영 후: from the end of the film; a place must be open on arrival and stay open until the
 *    visit ends.
 *  - A shop with no hours of its own takes its site's default hours.
 *  - Nothing open (a late session, say) → no stops; the screen says so.
 *
 * Distance is floors apart (one building, no walking route): 2 min + 1 per floor, at most 8.
 */
import type { Shop } from '@shared/types/shop';
import type { KioskId } from '@shared/types/kiosk';
import type { CinemaMovie, CinemaSession } from './lotteSample';
import type { LotteCourseInterest, LotteCoursePlan } from '@shared/types/lotte';
import {
  LOTTE_EAT,
  LOTTE_FACILITY,
  LOTTE_SHOP,
  compareShops,
  floorRank,
  isDutyFree,
  shopFloor,
} from './lotteSample';

export const WHEN_OPTIONS = [
  { id: 'before', label: '영화 보기 전' },
  { id: 'after', label: '영화 본 후' },
  { id: 'both', label: '앞뒤 모두' },
] as const;
export type CourseWhen = (typeof WHEN_OPTIONS)[number]['id'];

export const PARTY_OPTIONS = ['혼자', '2명', '3~4명', '5명 이상'] as const;
const LARGE_PARTY_FROM = 2; // 3~4명 and up linger longer at a table

/** Arrive this long before the start (상영관 입장). */
export const ENTER_BEFORE_MIN = 10;

interface Kind {
  id: 'cafe' | 'shop' | 'meal' | Interest;
  minutes: number;
  matches: (s: Shop) => boolean;
}
const cat = (s: Shop): string => s.secondCategoryKr ?? '';
const KINDS: Record<'cafe' | 'shop' | 'meal', Kind> = {
  cafe: {
    id: 'cafe',
    minutes: 40,
    matches: (s) => s.baseCategoryKr === LOTTE_EAT && /카페|디저트|베이커리/.test(cat(s)),
  },
  shop: {
    id: 'shop',
    minutes: 25,
    matches: (s) =>
      s.baseCategoryKr === LOTTE_SHOP &&
      /여성|영패션|컨템|남성|패션잡화|뷰티|화장품|스포츠|레저|라이프|리빙|키즈|아동/.test(cat(s)),
  },
  meal: {
    id: 'meal',
    minutes: 50,
    matches: (s) =>
      s.baseCategoryKr === LOTTE_EAT && /한식|양식|일식|중식|아시안|캐주얼|식당가/.test(cat(s)),
  },
};
/** Before the film: a coffee, then browsing. After: a meal, then dessert. */
const BEFORE_ORDER: readonly (keyof typeof KINDS)[] = ['cafe', 'shop', 'shop', 'shop'];
const AFTER_ORDER: readonly (keyof typeof KINDS)[] = ['meal', 'cafe'];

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

/** Planned stay per 즐길 거리, minutes (맛집 gets the 3~4명 table bonus like the default meal). */
const INTEREST_MINUTES: Record<Interest, number> = {
  맛집: 50,
  '카페·디저트': 40,
  장보기: 20,
  여성패션: 25,
  남성패션: 25,
  패션잡화: 25,
  뷰티: 25,
  스포츠: 25,
  키즈: 25,
  리빙: 25,
  영화: 0,
  문화: 60,
};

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

const interestKind = (i: Interest): Kind => ({
  id: i,
  minutes: INTEREST_MINUTES[i],
  matches: (s) => interestOf(s) === i,
});

/** Does this site have any place for the 즐길 거리 at all (duty-free aside)? */
export const hasInterest = (shops: readonly Shop[], i: Interest): boolean =>
  i === MOVIE_INTEREST || shops.some((s) => !isDutyFree(s) && interestOf(s) === i);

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

const walkBetween = (a: string, b: string): number =>
  Math.min(2 + Math.abs(floorRank(a) - floorRank(b)), 8);

export interface CourseStop {
  kind: 'here' | 'place' | 'enter' | 'movie';
  /** Arrival time, minutes from midnight. */
  at: number;
  floor: string | null;
  name: string;
  /** '카페·디저트 · 40분' / '2관 · 상영 10분 전 도착' / '19:15 ~ 21:17 · 122분' */
  detail: string;
  /** Green line on a place: '영업 중 · 22:00 까지'. */
  open?: string;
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
 * own for other languages (lotteCopy), so this planner stays free of the sheet and the stores.
 */
export interface CourseWords {
  here: string;
  kiosk: string;
  enter: string;
  /** '상영 10분 전 도착' */
  arriveEarly: (min: number) => string;
  /** '40분' */
  minutes: (min: number) => string;
  meal: string;
  dinner: string;
  /** '영업 중 · 22:00 까지' */
  openUntil: (hm: string) => string;
  /** '상영 후에도 영업 · 22:00 까지' */
  openAfterUntil: (hm: string) => string;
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
  meal: '식사',
  dinner: '저녁',
  openUntil: (hm) => `영업 중 · ${hm} 까지`,
  openAfterUntil: (hm) => `상영 후에도 영업 · ${hm} 까지`,
  shopName: (s) => s.shopNameKr,
  category: (s) => (s.secondCategoryKr ?? '').replace(/^\d+-/, ''),
  hall: (screen) => screen,
};

export interface Course {
  stops: CourseStop[];
  beforeMinutes: number;
  afterMinutes: number;
  /** True when a requested half found no open place. */
  emptyBefore: boolean;
  emptyAfter: boolean;
  /** Picked 즐길 거리 that found no place in either half (time or hours). */
  skipped: Interest[];
}


/**
 * The nearest-open-shop picker both planners share: `pick` finds the nearest open shop of a kind
 * that fits [arrive, arrive + stay] and passes `leaveBy`; `place` writes it as a row; `used` keeps
 * a shop from coming up twice.
 */
function placePicker(shops: readonly Shop[], kioskId: KioskId, party: number, w: CourseWords) {
  const used = new Set<Shop['id']>();
  const pool = (k: Kind): Shop[] =>
    shops.filter((s) => k.matches(s) && !isDutyFree(s) && !used.has(s.id)).sort(compareShops);
  const stay = (k: Kind): number =>
    k.minutes + ((k.id === 'meal' || k.id === '맛집') && party >= LARGE_PARTY_FROM ? 10 : 0);

  /** The nearest open shop of this kind that fits [arrive, arrive + stay] and still leaves time. */
  const pick = (
    k: Kind,
    from: string,
    leaveBy: (s: Shop, arrive: number, minutes: number) => boolean,
    t: number,
  ): { shop: Shop; arrive: number; minutes: number; walk: number } | null => {
    let best: { shop: Shop; arrive: number; minutes: number; walk: number } | null = null;
    for (const s of pool(k)) {
      const walk = walkBetween(from, shopFloor(s));
      const arrive = t + walk;
      const minutes = stay(k);
      const h = shopHours(s, kioskId);
      if (arrive < h.open || arrive + minutes > h.close) continue;
      if (!leaveBy(s, arrive, minutes)) continue;
      if (!best || walk < best.walk) best = { shop: s, arrive, minutes, walk };
    }
    return best;
  };

  const place = (
    p: { shop: Shop; arrive: number; minutes: number; walk: number },
    k: Kind,
    after: boolean,
  ): CourseStop => {
    const close = toHm(shopHours(p.shop, kioskId).close);
    const meal = k.id === 'meal' || k.id === '맛집' ? `${p.arrive >= 17 * 60 ? w.dinner : w.meal} ` : '';
    return {
      kind: 'place',
      at: p.arrive,
      floor: shopFloor(p.shop),
      name: w.shopName(p.shop),
      detail: `${w.category(p.shop)} · ${meal}${w.minutes(p.minutes)}`,
      open: after ? w.openAfterUntil(close) : w.openUntil(close),
      walk: p.walk,
      stay: p.minutes,
      shop: p.shop,
    };
  };

  return { used, pick, place };
}

export function planCourse(args: {
  shops: readonly Shop[];
  kioskId: KioskId;
  movie: Pick<CinemaMovie, 'title' | 'runtimeMin'>;
  session: CinemaSession;
  when: CourseWhen;
  party: number;
  now: Date;
  /**
   * 즐길 거리 in the order picked (영화 ignored). Each goes in once, into the first half it fits;
   * a half that none of them fit gets the default stops. Empty or omitted = the default course.
   */
  interests?: readonly Interest[];
  /** Wording; Korean when omitted. */
  words?: CourseWords;
}): Course {
  const { shops, kioskId, movie, session, when, party, now } = args;
  const w = args.words ?? COURSE_KO;
  const floors = siteFloors(kioskId);
  const start = toMin(session.start);
  const end = start + movie.runtimeMin;
  const enterAt = start - ENTER_BEFORE_MIN;
  const nowMin = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5;
  const cinemaFloor = floors.cinema ?? floors.kiosk;
  const { used, pick, place } = placePicker(shops, kioskId, party, w);

  const stops: CourseStop[] = [
    { kind: 'here', at: nowMin, floor: floors.kiosk, name: w.here, detail: `${w.kiosk} · ${floors.kiosk}` },
  ];

  const picks = [...new Set(args.interests ?? [])].filter((i) => i !== MOVIE_INTEREST);
  const placed = new Set<Interest>();
  /**
   * One half: the picks not yet placed, each tried once in order (a miss is skipped, the next is
   * tried); when picks were given but none fit, or none were given, the default order — which
   * stops at its first miss, as it always has.
   */
  const fill = (
    defaults: readonly (keyof typeof KINDS)[],
    from: { t: number; at: string },
    leaveBy: (s: Shop, arrive: number, minutes: number) => boolean,
    after: boolean,
  ): { t: number; at: string } => {
    let cur = from;
    const add = (k: Kind, interest: CourseStop['interest']): boolean => {
      const p = pick(k, cur.at, leaveBy, cur.t);
      if (!p) return false;
      used.add(p.shop.id);
      stops.push({ ...place(p, k, after), ...(interest ? { interest } : {}) });
      cur = { t: p.arrive + p.minutes, at: shopFloor(p.shop) };
      return true;
    };
    let any = false;
    for (const i of picks) {
      if (placed.has(i)) continue;
      if (add(interestKind(i), i)) {
        placed.add(i);
        any = true;
      }
    }
    if (!any) {
      for (const id of defaults) if (!add(KINDS[id], picks.length > 0 ? 'default' : undefined)) break;
    }
    return cur;
  };

  let emptyBefore = false;
  let t = nowMin;
  let at = floors.kiosk;
  if (when !== 'after') {
    ({ t, at } = fill(
      BEFORE_ORDER,
      { t, at },
      (s, arrive, minutes) => arrive + minutes + walkBetween(shopFloor(s), cinemaFloor) <= enterAt,
      false,
    ));
    emptyBefore = stops.length === 1;
  }
  stops.push({
    kind: 'enter',
    at: enterAt,
    floor: floors.cinema,
    name: w.enter,
    detail: `${w.hall(session.screen)} · ${w.arriveEarly(ENTER_BEFORE_MIN)}`,
    walk: walkBetween(at, cinemaFloor),
  });
  stops.push({
    kind: 'movie',
    at: start,
    floor: null,
    name: movie.title,
    detail: `${session.start} ~ ${toHm(end)} · ${w.minutes(movie.runtimeMin)}`,
  });

  let emptyAfter = false;
  let afterMinutes = 0;
  if (when !== 'before') {
    const before = stops.length;
    const done = fill(AFTER_ORDER, { t: end, at: cinemaFloor }, () => true, true);
    afterMinutes = done.t - end;
    emptyAfter = stops.length === before;
  }

  return {
    stops,
    beforeMinutes: when === 'after' ? 0 : Math.max(0, enterAt - nowMin),
    afterMinutes,
    emptyBefore,
    emptyAfter,
    skipped: picks.filter((i) => !placed.has(i)),
  };
}

/** '1시간 20분' / '50분' */
export const spanLabel = (min: number): string =>
  min >= 60 ? `${Math.floor(min / 60)}시간${min % 60 ? ` ${min % 60}분` : ''}` : `${min}분`;

/** 머무를 시간 (STAY_OPTIONS order): minutes from 출발 to leaving the last place, and how many places. */
const STAY_PLAN: readonly { budget: number; max: number }[] = [
  { budget: 60, max: 2 },
  { budget: 120, max: 3 },
  { budget: 180, max: 3 },
  { budget: 240, max: 4 },
];
/** No picks: at mealtimes (11~14 · 17~20) a meal first, otherwise a coffee first. */
const MEAL_FIRST: readonly (keyof typeof KINDS)[] = ['meal', 'cafe', 'shop', 'shop'];
const CAFE_FIRST: readonly (keyof typeof KINDS)[] = ['cafe', 'shop', 'meal', 'shop'];

/**
 * A course without a film — 롯데 추천 코스, and 나만의 코스 with 영화는 안 봐요. The rules of
 * `POST /api/lotte/courses/recommend` (RECOMMENDED · CUSTOM): from now, the nearest open places
 * that all fit in the 머무를 시간 (60 · 120 · 180 · 240 minutes, up to 2 · 3 · 3 · 4 places). The
 * picks go in their order, once each, then round again while there is room (맛집 never twice); with
 * no picks, or none that fit, the default order.
 */
export function planStay(args: {
  shops: readonly Shop[];
  kioskId: KioskId;
  /** STAY_OPTIONS index: 0 1시간 이내 · 1 1 ~ 2시간 · 2 2 ~ 3시간 · 3 3시간 이상. */
  stay: number;
  party: number;
  now: Date;
  interests?: readonly Interest[];
  words?: CourseWords;
}): Course {
  const { shops, kioskId, party, now } = args;
  const w = args.words ?? COURSE_KO;
  const plan = STAY_PLAN[args.stay] ?? STAY_PLAN[1]!;
  const floors = siteFloors(kioskId);
  const nowMin = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5;
  const endBy = nowMin + plan.budget;
  const { used, pick, place } = placePicker(shops, kioskId, party, w);
  const stops: CourseStop[] = [
    { kind: 'here', at: nowMin, floor: floors.kiosk, name: w.here, detail: `${w.kiosk} · ${floors.kiosk}` },
  ];
  let cur = { t: nowMin, at: floors.kiosk };
  const places = (): number => stops.length - 1;
  const add = (k: Kind, interest: CourseStop['interest']): boolean => {
    const p = pick(k, cur.at, (_s, arrive, minutes) => arrive + minutes <= endBy, cur.t);
    if (!p) return false;
    used.add(p.shop.id);
    stops.push({ ...place(p, k, false), ...(interest ? { interest } : {}) });
    cur = { t: p.arrive + p.minutes, at: shopFloor(p.shop) };
    return true;
  };

  const picks = [...new Set(args.interests ?? [])].filter((i) => i !== MOVIE_INTEREST);
  const placed = new Set<Interest>();
  for (let round = 0; round < 2 && places() < plan.max; round += 1) {
    for (const i of picks) {
      if (places() >= plan.max) break;
      if (round > 0 && (i === '맛집' || !placed.has(i))) continue;
      if (add(interestKind(i), i)) placed.add(i);
    }
  }
  if (placed.size === 0) {
    const hour = Math.floor(nowMin / 60);
    const meal = (hour >= 11 && hour < 14) || (hour >= 17 && hour < 20);
    for (const id of meal ? MEAL_FIRST : CAFE_FIRST) {
      if (places() >= plan.max) break;
      add(KINDS[id], picks.length > 0 ? 'default' : undefined);
    }
  }
  return {
    stops,
    beforeMinutes: cur.t - nowMin,
    afterMinutes: 0,
    emptyBefore: places() === 0,
    emptyAfter: false,
    skipped: picks.filter((i) => !placed.has(i)),
  };
}

/**
 * A course `POST /api/lotte/courses/recommend` planned, in the planner's own shape — HERE becomes
 * 지금 여기, each PLACE a place row carrying this site's shop (for its 8-language name, photo and
 * 상세) by `shopId`. A place whose shop the catalogue does not hold keeps the server's Korean name.
 */
export function courseFromServer(plan: LotteCoursePlan, shops: readonly Shop[], words?: CourseWords): Course {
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
    }
  }
  return {
    stops,
    beforeMinutes: plan.totalMinutes,
    afterMinutes: 0,
    emptyBefore: !stops.some((x) => x.kind === 'place'),
    emptyAfter: false,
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
