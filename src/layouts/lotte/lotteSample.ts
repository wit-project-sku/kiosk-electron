/**
 * Fallback content for the 롯데 screens. Shops, 상영 시간표, 사연 and 영화 나눔 now come from the
 * server (see withLotteFallback and LotteService); what is left here is what the server does not
 * carry yet — 시설안내 rows, events, 여기는 롯데 — plus the offline stand-ins. Stores come from the
 * collected list (docs/lotte-shop-data); everything named 예시 is made up.
 */
import type { Shop } from '@shared/types/shop';
import type { KioskId } from '@shared/types/kiosk';
import { KIOSK_LOCATIONS } from '@shared/config/kioskLocations';
import { LOTTE_SHOP_ROWS } from './lotteShops.generated';

export const LOTTE_EAT = '롯데 뭐먹지';
export const LOTTE_SHOP = '롯데 뭐사지';
/** baseCategoryKr of every 시설안내 row (the shops API's name for the base). */
export const LOTTE_FACILITY = '롯데 시설안내';
const SITE_FALLBACK = 'W012';

/** A kiosk id's number — W012 → 12, the server's kioskId for it (/api/kiosks/{n}, sights rows). */
export const kioskNumOf = (kioskId: string): number => Number(kioskId.replace(/\D/g, ''));

/**
 * The 롯데 kiosks' numbers, off the location table (W012~W014 → 12~14). Hand-kept 11~13 lists
 * outlived the renumbering and left sites out (2026-12-10).
 */
export const LOTTE_KIOSK_NUMS: ReadonlySet<number> = new Set(
  Object.values(KIOSK_LOCATIONS)
    .filter((l) => l.layout === 'LOTTE')
    .map((l) => kioskNumOf(l.code)),
);

/**
 * Collected store list as Shop rows; descriptions and translations come later. A 롯데 site the
 * list never covered (홍대입구) gets none — another site's stores would be wrong, not a stand-in;
 * only a test rig previewing 롯데 under a non-롯데 id borrows 롯데월드몰's.
 */
export function lotteShopsFor(kioskId: KioskId): Shop[] {
  const own = LOTTE_SHOP_ROWS[kioskId as keyof typeof LOTTE_SHOP_ROWS];
  const lotte = LOTTE_KIOSK_NUMS.has(kioskNumOf(kioskId));
  const rows = own ?? (lotte ? [] : LOTTE_SHOP_ROWS[SITE_FALLBACK]);
  const num = lotte ? kioskNumOf(kioskId) : kioskNumOf(SITE_FALLBACK);
  return rows.map(
    ([id, name, base, second, address, tel, open]) =>
      ({
        id,
        no: String(id),
        kioskId: num,
        shopNameKr: name,
        baseCategoryKr: base,
        secondCategoryKr: second,
        aiCategoryKr: null,
        addressKr: address,
        hashTagKr: '',
        descriptionKr: '',
        shopNameEn: name,
        baseCategoryEn: base,
        secondCategoryEn: second,
        addressEn: address,
        hashTagEn: '',
        descriptionEn: '',
        shopNameJp: name,
        baseCategoryJp: base,
        secondCategoryJp: second,
        addressJp: address,
        hashTagJp: '',
        descriptionJp: '',
        shopNameCh: name,
        baseCategoryCh: base,
        secondCategoryCh: second,
        addressCh: address,
        hashTagCh: '',
        descriptionCh: '',
        openTime: open.replace(/^Open>\s*/, ''),
        tel,
        images: [],
      }) as unknown as Shop,
  );
}

/** The sheet keeps the floor as the address's last word. */
export const shopFloor = (shop: Pick<Shop, 'addressKr'>): string =>
  shop.addressKr.split(' ').at(-1) ?? '';
export const floorRank = (floor: string): number => {
  const basement = /^B(\d+)F$/.exec(floor);
  if (basement) return -Number(basement[1]);
  const upper = /^(\d+)F$/.exec(floor);
  return upper ? Number(upper[1]) : 999;
};

/**
 * List order: duty-free counts last (they need a passport and a flight, and 99 of them on one floor
 * would bury the mall), then top floor down, then name.
 */
export const isDutyFree = (shop: Pick<Shop, 'shopNameKr'>): boolean =>
  shop.shopNameKr.includes('면세점');
export const compareShops = (a: Shop, b: Shop): number =>
  Number(isDutyFree(a)) - Number(isDutyFree(b)) ||
  floorRank(shopFloor(b)) - floorRank(shopFloor(a)) ||
  a.shopNameKr.localeCompare(b.shopNameKr, 'ko');

/**
 * 목록 order (뭐먹지 · 뭐사지 · 시설안내), as on every other venue's list (JejuListScreen,
 * InsadongListScreen…): association members first, then the shops with photos — ranked by the
 * photos a row can SHOW (two, so 2 → 1 → 0) — and only then {@link compareShops}.
 */
export const compareListShops = (a: Shop, b: Shop): number => {
  // Same count as shopImages(): rows with a URL. Counted here so this file stays free of renderer
  // imports (the node typecheck compiles it through lotteCoursePlan's test).
  const shown = (s: Shop): number => Math.min((s.images ?? []).filter((i) => !!i.imageUrl).length, 2);
  return (
    Number(!!b.fromAssociation) - Number(!!a.fromAssociation) ||
    shown(b) - shown(a) ||
    compareShops(a, b)
  );
};

export interface CinemaSession {
  /** 'HH:MM' */
  start: string;
  /** The feed's own start ('2026-12-22T16:15:00', KST) — what the course request sends back.
   *  Absent on the sample timetable and the sample halls. */
  startAt?: string;
  end: string;
  screen: string;
  /** '2D' · 'IMAX' … — '' when the feed does not say (the 롯데시네마 API does not). */
  format: string;
  /** null when 롯데시네마 does not send seat counts. */
  seatsLeft: number | null;
  seatsTotal: number | null;
}
export interface CinemaMovie {
  title: string;
  /** null when the feed has no rating. */
  grade: '전체' | '12' | '15' | '19' | null;
  runtimeMin: number;
  posterUrl?: string | null;
  sessions: CinemaSession[];
}

const clock = (minutes: number): string =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/**
 * Sample timetable with the fields the 롯데시네마 feed returns (name, start·end, screen, format, seats,
 * rating). Laid out from the current time so the screens can be reviewed at any hour.
 */
export function sampleCinema(now: Date): CinemaMovie[] {
  const base = Math.floor((now.getHours() * 60 + now.getMinutes()) / 5) * 5;
  const make = (
    title: string,
    grade: CinemaMovie['grade'],
    runtimeMin: number,
    offsets: number[],
    screen: string,
    format: string,
  ): CinemaMovie => ({
    title,
    grade,
    runtimeMin,
    sessions: offsets.map((o, i) => ({
      start: clock(base + o),
      end: clock(base + o + runtimeMin),
      screen,
      format,
      seatsLeft: Math.max(4, 180 - i * 57),
      seatsTotal: 220,
    })),
  });
  return [
    make('예시 영화 A', '12', 111, [15, 140, 265], '6관', '2D'),
    make('예시 영화 B', '15', 122, [25, 165, 300], '2관', '2D'),
    make('예시 영화 C', '전체', 98, [40, 150], '4관', '4D'),
    make('예시 영화 D', '19', 145, [70, 230], '19관', 'IMAX'),
    make('예시 영화 E', '15', 104, [95, 210, 330], '8관', '2D'),
  ];
}

/** Sessions in start order across movies — what the home board steps through. */
export const upcomingSessions = (
  movies: CinemaMovie[],
): (CinemaSession & Pick<CinemaMovie, 'title' | 'grade'>)[] =>
  movies
    .flatMap((m) => m.sessions.map((s) => ({ ...s, title: m.title, grade: m.grade })))
    .sort((x, y) => x.start.localeCompare(y.start));

export type AboutTab = 'facility' | 'sights' | 'nearby';
export interface AboutItem {
  tab: AboutTab;
  name: string;
  /** Where it is, read from the collected list. The introductions come with the content. */
  place: string;
}

const ABOUT: Record<string, readonly AboutItem[]> = {
  W012: [
    { tab: 'facility', name: '서울스카이', place: '롯데월드타워' },
    { tab: 'facility', name: '롯데시네마', place: '롯데월드몰 5F' },
    { tab: 'facility', name: '롯데월드 아쿠아리움', place: '롯데월드몰 B1F' },
    { tab: 'facility', name: '롯데콘서트홀', place: '롯데월드몰' },
    { tab: 'sights', name: '아레나광장', place: '롯데월드몰 1F' },
    { tab: 'sights', name: '롯데뮤지엄', place: '에비뉴엘' },
  ],
  W013: [
    { tab: 'facility', name: '롯데문화센터', place: '롯데백화점 청량리점' },
    { tab: 'facility', name: '샤롯데가든', place: '롯데백화점 청량리점 9F' },
    { tab: 'sights', name: '테라스가든', place: '롯데백화점 청량리점' },
  ],
  // 롯데시네마 홍대입구점 — 건대스타시티점's list until its own is collected (copied 2026-12-07).
  W014: [
    { tab: 'facility', name: '롯데문화센터', place: '롯데백화점 건대스타시티점' },
    { tab: 'facility', name: '롯데웨딩센터', place: '롯데백화점 건대스타시티점' },
  ],
};
export const lotteAbout = (kioskId: KioskId): readonly AboutItem[] =>
  ABOUT[kioskId] ?? ABOUT[SITE_FALLBACK]!;

export interface LotteSiteInfo {
  short: string;
  cinema: string;
  notice: string;
  /** Name on the 화장실 building tab for the main building. */
  branch: string;
  /** The site's buildings. Each is a 건물 단추 on the home (a tile, or a pill over the art) that opens
   *  건물 안내 (C-04 · A-07) for that building. */
  buildings: readonly string[];
  art: string | null;
  /**
   * The panel's foot is kept for a 영화 예고편 video (청량리 · 홍대입구, 2026-12-15): no building art
   * and no 건물 단추, so these homes have no way into 건물 안내. Until the video comes the foot shows
   * a '영화 예고편 자리' placeholder (LotteHome .trailerSlot).
   */
  trailerFoot?: true;
  /**
   * The home's 화장실 opens 롯데 시설안내 (its 화장실 chip first) instead of the 층별안내 with the
   * 화장실 marked — for a site the server has no plans for (홍대입구: 롯데시네마 홍대점(화장실)
   * 100:325, "도면 없이 목록").
   */
  restroomList?: boolean;
  /**
   * Figma 홈-W011 (8869:21862, 2026-11-26): the building art becomes a third tile row inside the
   * panel — one 300×300 plate per building, in `buildings` order (`plate` colour, `icon` drawn
   * `size` square on it). null keeps the art + 건물 단추 (the A-01 home). ♿ draws the same tiles in its panel.
   */
  buildingTiles: readonly { icon: string; plate: string; size: number }[] | null;
  /**
   * Figma 홈-W011 (10128:27168, 2026-12-16): the building tile row becomes one night-scene picture
   * across the panel's foot (1889 × 489), each building a tap zone with its name under it. `art` is
   * the night sky (scene_…_v4); `buildings` is the one drawing of all four (the hotspots' shared
   * graphic), laid over it whole so no seam shows where the tap zones meet. Boxes are
   * frame-relative; spots run left to right and `labelX` is the name's centre. ♿ keeps the
   * buildingTiles.
   */
  buildingScene?: {
    art: string;
    buildings: { art: string; x: number; y: number; w: number; h: number };
    spots: readonly { building: string; x: number; y: number; w: number; h: number; labelX: number }[];
  };
  /**
   * WIT-WITH 화면정의서 홈 (9882:2089, '261215 수정 메인 홈 버튼'): the panel is two rows of four
   * square buttons — 롯데시네마 · 영화 나눔 · 뭐먹지 · 뭐사지 / 여기는 롯데 · 안녕 · 오늘의 사연 · this
   * site's building — each the designer's 300×300 export (home-btn-*), over the 영화 예고편 foot.
   * `building` is the 8th button's picture. ♿ keeps its own icon row.
   */
  squareTiles?: { building: string };
  /** Full-page home picture, drawn at 70% over white (the same frame). null keeps the flat field. */
  homeBg: string | null;
  /** Title of the home's 안녕 card — the A-01 frames name it per site (W012 '안녕 로시'). */
  helloTitle: string;
  /** 영업시간 shown on the department stores' 지점 소개 (A-07); '' for none (W014 홍대). */
  hours: string;
  /** Full site name — the header title of 건물 안내 (C-04 · A-07). */
  title: string;
}

/** The A-01 frames carry the same notice on all three sites (2026-11-13). */
const NOTICE_A01 =
  '복합문화공간을 지향하는 롯데시네마와 글로벌을 지향하며 다양한 콘텐츠를 만들어 나가는 롯데엔터테인먼트로 운영하며 전 세계의 문화 및 트렌드를 선도하는 기업으로 도약하고 있습니다.';

const SITE: Record<string, LotteSiteInfo> = {
  W012: {
    short: 'LOTTE WORLD MALL',
    cinema: '월드타워',
    notice: NOTICE_A01,
    branch: '월드몰',
    buildings: ['롯데월드', '롯데백화점 잠실점', '롯데타워', '롯데월드몰'],
    art: 'home-skyline',
    buildingTiles: [
      { icon: 'bldg-lotteworld', plate: '#FFD8F4', size: 280 },
      { icon: 'bldg-dept', plate: '#EDE5FC', size: 280 },
      { icon: 'bldg-tower', plate: '#DCDFFF', size: 300 },
      { icon: 'bldg-mall', plate: '#DAFFF0', size: 280 },
    ],
    // hotspot/* and label/* of 잠실 롯데 단지_일러스트 (10128:27220).
    buildingScene: {
      art: 'home-scene-jamsil',
      buildings: { art: 'home-scene-jamsil-buildings', x: 41.688, y: 51.751, w: 1875.972, h: 381.056 },
      spots: [
        { building: '롯데타워', x: 0, y: 20, w: 269.15, h: 454.86, labelX: 150 },
        { building: '롯데월드몰', x: 269.15, y: 212.38, w: 670.66, h: 262.48, labelX: 604.5 },
        { building: '롯데백화점 잠실점', x: 939.81, y: 123.27, w: 529.96, h: 351.59, labelX: 1205 },
        { building: '롯데월드', x: 1469.77, y: 39.42, w: 419.23, h: 435.45, labelX: 1671.5 },
      ],
    },
    homeBg: 'home-bg-lwm',
    helloTitle: '안녕 로시',
    hours: '10:30 ~ 22:00',
    title: '롯데월드몰',
  },
  W013: {
    short: 'LOTTE CHEONGNYANGNI',
    cinema: '청량리',
    notice: NOTICE_A01,
    branch: '청량리점',
    buildings: ['롯데백화점 청량리점'],
    art: null,
    trailerFoot: true,
    buildingTiles: null,
    squareTiles: { building: 'home-btn-bldg-w013' },
    homeBg: null,
    helloTitle: '안녕 롯데',
    hours: '',
    title: '롯데백화점 청량리점',
  },
  // 롯데시네마 홍대입구점 (와이즈파크) — a copy of 건대스타시티점 (2026-12-07) with its own names. No
  // hours: a cinema runs by its screenings, and 건대스타시티점's 쇼핑몰 · 백화점 hours are not its own —
  // 이용 안내 is the sheet's Here_Usage_Info@W014 (2026-12-11).
  W014: {
    short: 'LOTTE CINEMA HONGDAE',
    cinema: '홍대입구',
    notice: NOTICE_A01,
    branch: '홍대입구점',
    buildings: ['롯데시네마 홍대입구점'],
    art: null,
    trailerFoot: true,
    restroomList: true,
    buildingTiles: null,
    // 261215 홈 for 홍대 too (WIT-WITH 9966:20681): btn_08 is the 홍대입구점 building (9966:20985).
    squareTiles: { building: 'home-btn-bldg-w014' },
    homeBg: null,
    helloTitle: '안녕 롯데',
    hours: '',
    title: '롯데시네마 홍대입구점',
  },
};

export const lotteSite = (kioskId: KioskId): LotteSiteInfo => SITE[kioskId] ?? SITE[SITE_FALLBACK]!;
