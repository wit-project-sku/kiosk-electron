/**
 * Fallback content for the 롯데 screens. Shops, 상영 시간표, 사연 and 영화 나눔 now come from the
 * server (see withLotteFallback and LotteService); what is left here is what the server does not
 * carry yet — 시설안내 rows, events, 여기는 롯데 — plus the offline stand-ins. Stores come from the
 * collected list (docs/lotte-shop-data); everything named 예시 is made up.
 */
import type { Shop } from '@shared/types/shop';
import type { KioskId } from '@shared/types/kiosk';
import { LOTTE_SHOP_ROWS, type LotteShopRow } from './lotteShops.generated';

export const LOTTE_EAT = '롯데 뭐먹지';
export const LOTTE_SHOP = '롯데 뭐사지';
/** baseCategoryKr of every 시설안내 row (the shops API's name for the base). */
export const LOTTE_FACILITY = '롯데 시설안내';
const SITE_FALLBACK = 'W012';

/**
 * This site's entry in a per-site table. A 롯데 site this app knows (the SITE table below) never
 * borrows another branch's content: what it lacks comes back `empty`. Only an id that is not a
 * 롯데 site (a dev build, a test rig before it picks one) reads 롯데월드몰's (W012).
 */
export function siteEntry<T>(table: Readonly<Record<string, T | undefined>>, kioskId: KioskId, empty: T): T {
  return table[kioskId] ?? (isLotteSite(kioskId) ? empty : (table[SITE_FALLBACK] ?? empty));
}

/** True for a 롯데 site this app knows (W012~W015). */
export const isLotteSite = (kioskId: KioskId): boolean => kioskId in SITE;

/** Collected store list as Shop rows; descriptions and translations come later. */
export function lotteShopsFor(kioskId: KioskId): Shop[] {
  const rows = siteEntry<LotteShopRow[]>(LOTTE_SHOP_ROWS, kioskId, []);
  return rows.map(
    ([id, name, base, second, address, tel, open]) =>
      ({
        id,
        no: String(id),
        kioskId: 11,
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
/**
 * 시설 안내 건물 탭 — 월드몰(W012)은 몰 · 타워로 나눈다. 에비뉴엘은 몰·타워 단지 안의 공간이라 따로 탭을 두지
 * 않고 몰 탭에 넣는다(2026-12-01 결정 — "에비뉴엘 5F" 처럼 주소에는 그대로 남는다).
 */
export const facilityBuilding = (addressKr: string, branch: string): string =>
  addressKr.includes('타워') && !addressKr.includes('에비뉴엘') ? '타워' : branch;
/** 탭의 대표 장소 — 몰 탭은 에비뉴엘이 아닌 행을 먼저(도면 자리·영어 탭 이름이 "에비뉴엘"이 되지 않게). */
export const isAvenuel = (addressKr: string): boolean => addressKr.includes('에비뉴엘');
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

export type SampleEventCategory = 'ALL' | 'SHOW' | 'EXHIBITION' | 'ETC';

export const LOTTE_SAMPLE_EVENTS: ReadonlyArray<{
  id: number;
  title: string;
  location: string;
  category: Exclude<SampleEventCategory, 'ALL'>;
}> = [
  { id: 1, title: '예시 시즌 팝업', location: '1F 아트리움', category: 'ETC' },
  { id: 2, title: '예시 브랜드 위크', location: '2F 행사장', category: 'ETC' },
  { id: 3, title: '예시 미니 콘서트', location: '5F 광장', category: 'SHOW' },
  { id: 4, title: '예시 가족 공연', location: '4F 문화홀', category: 'SHOW' },
  { id: 5, title: '예시 작가 전시', location: '6F 갤러리', category: 'EXHIBITION' },
  { id: 6, title: '예시 사진 전시', location: 'B1 전시 공간', category: 'EXHIBITION' },
];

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
  W014: [
    { tab: 'facility', name: '롯데문화센터', place: '롯데백화점 건대스타시티점' },
    { tab: 'facility', name: '롯데웨딩센터', place: '롯데백화점 건대스타시티점' },
  ],
};
export const lotteAbout = (kioskId: KioskId): readonly AboutItem[] =>
  siteEntry<readonly AboutItem[]>(ABOUT, kioskId, []);

export interface LotteSiteInfo {
  short: string;
  cinema: string;
  /** The home notice when the sheet has no Home_Notice row for the site — Korean, or per language. */
  notice: string | Readonly<Record<string, string>>;
  /** Name on the 화장실 building tab for the main building. */
  branch: string;
  /** Captions under the home's building art (스타시티 has only a placeholder so far). Each is a 건물 단추
   *  that opens 건물 안내 (C-04 · A-07) for that building. */
  buildings: readonly string[];
  art: string | null;
  /**
   * When set, the art FILLS the 1808×548 box (object-fit: cover) at this object-position, as the
   * frame crops it — W013's is 1847.6 wide, cut 39 on the left. Unset: contained (W012).
   */
  artPosition?: string;
  /** Top of a single-building site's one 건물 단추 (the frames differ: W013 3233, W014 3220). */
  buildingBtnTop?: number;
  /**
   * Figma 홈-W011 (8869:21862, 2026-11-26): the building art becomes a third tile row inside the
   * panel — one 300×300 plate per building, in `buildings` order (`plate` colour, `icon` drawn
   * `size` square on it). null keeps the art + 건물 단추 (the A-01 home). ♿ always keeps the art.
   */
  buildingTiles: readonly { icon: string; plate: string; size: number }[] | null;
  /** Full-page home picture, drawn at 70% over white (the same frame). null keeps the flat field. */
  homeBg: string | null;
  /** Title of the home's 안녕 card — the A-01 frames name it per site (W012 '안녕 로시'). */
  helloTitle: string;
  /** 영업시간 shown on the department stores' 지점 소개 (A-07). */
  hours: string;
  /** Full site name — the header title of 건물 안내 (C-04 · A-07). */
  title: string;
  /**
   * false: the site has no floor plans (the floor-guide API returns none, W015). The home's 화장실
   * opens the 시설안내 list on its 화장실 category instead of the 층별안내, and no button leads to
   * the 층별안내. Unset: the site has plans.
   */
  floorMaps?: false;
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
    art: 'home-art-cheongnyangni',
    buildingBtnTop: 3098,
    buildingTiles: null,
    homeBg: null,
    helloTitle: '안녕 롯데',
    hours: '쇼핑몰 10:30 ~ 22:00 · 백화점 10:30 ~ 20:00',
    title: '롯데백화점 청량리점',
  },
  W014: {
    short: 'LOTTE STAR CITY',
    cinema: '건대입구',
    notice: NOTICE_A01,
    branch: '건대스타시티점',
    buildings: ['롯데백화점 건대스타시티점'],
    art: 'home-art-starcity',
    buildingBtnTop: 3098,
    buildingTiles: null,
    homeBg: null,
    helloTitle: '안녕 롯데',
    hours: '쇼핑몰 10:30 ~ 22:00 · 백화점 10:30 ~ 20:00',
    title: '롯데백화점 건대스타시티점',
  },
  // 롯데시네마 홍대입구 (와이즈파크 8F~11F): one building, no floor plans. No building art yet —
  // the home shows the art placeholder rather than another branch's picture.
  W015: {
    short: 'LOTTE CINEMA HONGDAE',
    cinema: '홍대입구',
    notice: {
      ko: '롯데시네마 홍대입구에 오신 것을 환영합니다',
      en: 'Welcome to LOTTE CINEMA Hongdae',
      ja: 'ロッテシネマ 弘大入口へようこそ',
      zh: '欢迎光临乐天影城弘大入口店',
      vi: 'Chào mừng đến LOTTE CINEMA Hongdae',
      th: 'ยินดีต้อนรับสู่ล็อตเต้ซีเนม่า ฮงแด',
      ru: 'Добро пожаловать в LOTTE CINEMA Хондэ',
      id: 'Selamat datang di LOTTE CINEMA Hongdae',
    },
    branch: '홍대입구',
    buildings: ['롯데시네마 홍대입구'],
    art: null,
    buildingBtnTop: 3098,
    buildingTiles: null,
    homeBg: null,
    helloTitle: '안녕 롯데',
    hours: '11:00 ~ 22:00',
    title: '롯데시네마 홍대입구',
    floorMaps: false,
  },
};

export const lotteSite = (kioskId: KioskId): LotteSiteInfo => SITE[kioskId] ?? SITE[SITE_FALLBACK]!;

/** False where the site has no floor plans — see {@link LotteSiteInfo.floorMaps}. */
export const hasFloorMaps = (kioskId: KioskId): boolean => lotteSite(kioskId).floorMaps !== false;
