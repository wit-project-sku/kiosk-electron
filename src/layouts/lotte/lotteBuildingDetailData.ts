import type { LotteFloorBuilding } from '@shared/types/lotte';

/**
 * PUBLISHING STAGE (2026-12-01): content for the W012 건물 상세 — Figma 잠실-W012 (15:1174), one frame
 * per building (롯데백화점 · 롯데월드몰 · 롯데월드 · 롯데월드타워) — and each building's 소개 page
 * (잠실-롯데백화점상세 14:1105; 잠실 GUI 19:1458 for 월드몰 · 롯데월드 · 타워).
 *
 * Copied from the frames as they stand, Korean only. The next step replaces the copy and the
 * 핫스팟 rows with GET /api/lotte/buildings (summary · body · hotspots · images, 8 languages);
 * these rows have no photos, so their cards show the no-image picture.
 */

export interface DetailButton {
  label: string;
  /** lotteIconUrl key. */
  icon: string;
  /** Drawn size of the icon box — the frames draw these art at 356 ~ 387. */
  size: number;
  /** Its Localization_Lotte row (the label is the fallback while the sheet has none). */
  key: string;
  /** Opens the building's 소개 page (BuildingDetail.intro). */
  opensIntro?: boolean;
  /** Opens 층별안내 on BuildingDetail.floors (Figma 도면 25:2825). */
  opensFloors?: boolean;
  /** Opens 롯데 시설안내 (the 'help' list on this site's facility rows), 뒤로 coming back here. */
  opensFacilities?: boolean;
}

/** A box on a 소개 page, in artboard px from the page's top-left. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** One photo + copy row of a 소개 page; `flip` puts the copy left of the photo. */
export interface IntroFeature {
  /** Absent where the frame draws the row without a photo. */
  photo?: string;
  /** Where the frame draws the photo (cropped to fill). */
  box?: Box;
  /** CSS object-position when the frame crops the photo off-centre. */
  photoPosition?: string;
  /** The copy column's left edge — or, flipped, its right edge. */
  textX: number;
  /** Tops of the eyebrow, title and body lines. */
  tops: readonly [number, number, number];
  /** The title's line height where the frame sets it on two lines (`\n`) — 77 (타워 · 홍대입구 row 2, 롯데월드 row 3). */
  titleLine?: number;
  eyebrow: string;
  title: string;
  desc: string;
  flip?: boolean;
}

/** Each page's fade class (LotteBuildingDetail.module.css). */
export type IntroFade =
  | 'introFadeDept'
  | 'introFadeMall'
  | 'introFadeWorld'
  | 'introFadeTower'
  | 'introFadeCheongnyangni'
  | 'introFadeStarcity'
  | 'introFadeHongdae';

/** A building's 소개 page: copy, and the frame's tops (the pages differ in length and rhythm). */
export interface BuildingIntro {
  /** Page height (the frames run 4248 ~ 4480; the artboard shows 3840 and scrolls). */
  height: number;
  fade: IntroFade;
  /** The top photo's opacity where the 소개 frame differs from the 상세's (청량리: 0.9 vs 0.94). */
  heroOpacity?: number;
  /** English display line — set in Prata, which the app does not ship, so it is drawn as the
   *  frame's own render (headlineArt); the text stays as its alt. */
  headline: string;
  /** The headline exported from the frame (Figma render bounds, 1×), centred on the headline box. */
  headlineArt: string;
  headlineTop: number;
  /** Lines under the headline. */
  lead: readonly string[];
  leadTop: number;
  sectionTitle: string;
  sectionTop: number;
  sectionBody: readonly string[];
  bodyTop: number;
  features: readonly IntroFeature[];
  footer: string;
  footerTop: number;
}

export interface DetailSpot {
  name: string;
  address: string;
  desc: string;
}

/** Which of the frame's gradients fades the photo into the page (LotteBuildingDetail.module.css). */
export type DetailFade = 'fadeDept' | 'fadeMall' | 'fadeWorld' | 'fadeTower' | 'fadeStore' | 'fadeCinema';

/** A building's part of its sheet keys (Localization_Lotte): Building_Mall_Headline … */
export type BuildingCode = 'Dept' | 'Mall' | 'World' | 'Tower' | 'Cheongnyangni' | 'StarCity' | 'Hongdae';

export interface BuildingDetail {
  code: BuildingCode;
  /** The translucent title pill between 홈 and 뒤로. */
  title: string;
  hero: string;
  heroOpacity: number;
  /** The photo's height where the frame's is not the layout's 1613 (홍대입구: 1439). */
  heroHeight?: number;
  fade: DetailFade;
  /** White date and title over a dark photo (타워). */
  light?: boolean;
  headline: string;
  body: string;
  /** The headline's font size where the frame's is not the layout's 78 (홍대입구: 90). */
  headlineSize?: number;
  /** The headline's letter-spacing in em where the frame sets one (홍대입구: −3%). */
  headlineSpacing?: number;
  /** The block's width — the headline's box — where the frame's is not the layout's 1249 (홍대입구: 1290). */
  introWidth?: number;
  /** The introduction's width where the frame's is not the layout's 1071 (홍대입구: 1284, one line). */
  bodyWidth?: number;
  /** The space between headline and introduction where the frame's is not the layout's 64 (홍대입구: 49.2). */
  bodyGap?: number;
  /**
   * Where the headline + introduction block ends, when the frame's Korean is not the layout's
   * two lines + two lines from y947 (→ 1329.8). 홍대입구's one-line introduction ends at 1252.
   */
  introFoot?: number;
  /** '어떤 정보를 찾으시나요?' — the first opens the 소개 page, the second 층별안내. */
  buttons: readonly [DetailButton, DetailButton];
  hotTitle: string;
  /** hotTitle's sheet row — the frames use two titles (핫한 / 인기있는). */
  hotKey: 'Building_Hot_Title' | 'Building_Hot_Title_Popular';
  spots: readonly DetailSpot[];
  intro?: BuildingIntro;
  /** The floor-guide building its 층별안내 button opens (GET /api/lotte/floor-guide). */
  floors?: LotteFloorBuilding;
}

const FOOTER = '당신의 모든 순간, 롯데와 함께.';

/* ── 소개 pages ─────────────────────────────────────────────────────────────────────────── */

/**
 * 잠실-롯데백화점상세 (14:1105), its photo rows as re-laid in 잠실 (67:629, 2026-12-07).
 *
 * 2026-12-07 every 소개 page's photos moved in to 166 from the artboard's outer edge (the frames
 * 67:629 · 67:741~743 · 청량리 67:707 · 건대스타시티 67:557; 홍대입구 52:60 was already ~160). The
 * frames place them at 155 ~ 169; the app sets exactly 166 and keeps each frame's top, height and
 * inner edge (the copy side), and its copy positions.
 */
const DEPT_INTRO: BuildingIntro = {
  height: 4375,
  fade: 'introFadeDept',
  headline: 'Where Every Moment Becomes Extraordinary.',
  headlineArt: 'bldg-intro-title-moment',
  headlineTop: 772,
  lead: ['당신의 모든 순간이 특별해지는 곳', '롯데 잠실점 입니다.'],
  leadTop: 1176,
  sectionTitle: '취향과 문화가 만나는 특별한 라이프스타일 공간',
  sectionTop: 1485,
  sectionBody: [
    '트렌디한 패션과 다양한 브랜드,',
    '맛있는 음식과 즐거운 문화생활까지',
    '롯데백화점에서 일상의 새로운 즐거움을 만나보세요.',
  ],
  bodyTop: 1604,
  features: [
    {
      photo: 'bldg-dept-intro-style',
      box: { left: 166, top: 1949, width: 916, height: 593 },
      textX: 1143,
      tops: [2131, 2201, 2303],
      eyebrow: 'SHOPPING & STYLE',
      title: '나만의 취향을 발견하는 공간',
      desc: '하이엔드 브랜드와 감각적인 스타일을 만나는 즐거움',
    },
    {
      photo: 'bldg-dept-intro-food',
      box: { left: 1080, top: 2706, width: 914, height: 609 },
      photoPosition: 'top',
      textX: 1006,
      tops: [2895, 2965, 3067],
      eyebrow: 'FOOD & LIFE',
      title: '일상을 채우는 특별한 미식',
      desc: '엄선된 그로서리와 다채로운 다이닝의 품격',
      flip: true,
    },
    {
      photo: 'bldg-dept-intro-lounge',
      box: { left: 166, top: 3478, width: 914, height: 600 },
      textX: 1143,
      tops: [3651, 3721, 3823],
      eyebrow: 'LEISURE & LOUNGE',
      title: '영감과 여유가 흐르는 시간',
      desc: '머무는 순간조차 특별해지는 프리미엄 여가 공간',
    },
  ],
  footer: FOOTER,
  footerTop: 4256,
};

/** 잠실 GUI · 월드몰 (19:1566; photo rows 67:743, at 166 — see DEPT_INTRO). */
const MALL_INTRO: BuildingIntro = {
  height: 4480,
  fade: 'introFadeMall',
  headline: 'Curated Style, Inspired Everyday',
  headlineArt: 'bldg-intro-title-mall',
  headlineTop: 909,
  lead: ['글로벌 트렌드부터 감각적인 미식, 다채로운 문화까지 한곳에서 만나보세요.'],
  leadTop: 1209,
  sectionTitle: '취향과 문화가 만나는 복합 라이프스타일 공간',
  sectionTop: 1518,
  sectionBody: ['트렌디한 패션 플래그십부터 미식과 팝업까지,', '일상에 영감을 더하는 다채로운 경험을 한곳에서 만나보세요.'],
  bodyTop: 1637,
  features: [
    {
      photo: 'bldg-mall-intro-1',
      box: { left: 166, top: 1947, width: 908, height: 606 },
      textX: 1148,
      tops: [2152, 2227, 2329],
      eyebrow: 'FASHION & TREND',
      title: '감각적인 스타일이 완성되는 곳',
      desc: '국내외 트렌디한 패션 브랜드와 플래그십의 만남',
    },
    {
      photo: 'bldg-mall-intro-2',
      box: { left: 1076, top: 2719, width: 918, height: 614 },
      textX: 1003,
      tops: [2957, 3027, 3129],
      eyebrow: 'DINING & CAFE',
      title: '미식의 즐거움이 머무는 시간',
      desc: '감각적인 인테리어와 함께 즐기는 특별한 다이닝',
      flip: true,
    },
    {
      photo: 'bldg-mall-intro-3',
      box: { left: 166, top: 3520, width: 908, height: 606 },
      textX: 1144,
      tops: [3736, 3806, 3908],
      eyebrow: 'CULTURE & POP-UP',
      title: '일상에 설렘을 더하는 체험 공간',
      // The frame repeats the title here (2026-12-01).
      desc: '일상에 설렘을 더하는 체험 공간',
    },
  ],
  footer: FOOTER,
  footerTop: 4333,
};

/** 잠실 GUI · 롯데월드 (19:1567; photo rows 67:742, at 166 — see DEPT_INTRO). */
const WORLD_INTRO: BuildingIntro = {
  height: 4248,
  fade: 'introFadeWorld',
  headline: 'Where Every Day Becomes a Fantasy.',
  headlineArt: 'bldg-intro-title-world',
  headlineTop: 909,
  lead: ['서울 도심 속에서 펼쳐지는 끝없는 스릴, 마법 같은 퍼레이드,', '그리고 잊지 못할 즐거움'],
  leadTop: 1209,
  sectionTitle: '매일 새로운 환상이 펼쳐지는 모험의 세계',
  sectionTop: 1518,
  sectionBody: ['짜릿한 어트랙션과 화려한 퍼레이드,', '밤하늘을 수놓는 매직캐슬까지 잊지 못할 설렘을 경험하세요.'],
  bodyTop: 1637,
  features: [
    {
      photo: 'bldg-world-intro-1',
      box: { left: 166, top: 1959, width: 908, height: 601 },
      textX: 1144,
      tops: [2152, 2227, 2329],
      eyebrow: 'THRILL & ADVENTURE',
      title: '도심 속에서 만나는 짜릿한 모험',
      desc: '사계절 내내 날씨 걱정 없이 즐기는 다이내믹 어트랙션',
    },
    {
      photo: 'bldg-world-intro-2',
      box: { left: 1076, top: 2719, width: 918, height: 553 },
      textX: 1003,
      tops: [2871, 2941, 3043],
      eyebrow: 'FESTIVAL & PARADE',
      title: '눈앞에 펼쳐지는 환상적인 축제',
      desc: '화려한 퍼레이드와 공연이 선사하는 동화 같은 순간',
      flip: true,
    },
    {
      photo: 'bldg-world-intro-3',
      box: { left: 166, top: 3470, width: 914, height: 495 },
      textX: 1144,
      tops: [3565, 3640, 3794],
      eyebrow: 'FANTASY & NIGHT',
      title: '빛으로 물드는\n로맨틱한 밤의 기억',
      titleLine: 77,
      desc: '은은한 조명 아래 낭만이 피어나는 시그니처 포토스팟',
    },
  ],
  footer: FOOTER,
  footerTop: 4101,
};

/** 잠실 GUI · 타워 (19:1568; photo rows 67:741, at 166 — see DEPT_INTRO). */
const TOWER_INTRO: BuildingIntro = {
  height: 4316,
  fade: 'introFadeTower',
  headline: 'Beyond the Skyline, Above the Ordinary.',
  headlineArt: 'bldg-intro-title-tower',
  headlineTop: 909,
  // The frame's second line names 건대스타시티점 (2026-12-01) — copied as drawn.
  lead: ['당신의 모든 순간이 특별해지는 곳', '롯데 건대스타시티점 입니다.'],
  leadTop: 1209,
  sectionTitle: '하늘과 맞닿은 곳에서 누리는 최상의 품격',
  sectionTop: 1518,
  sectionBody: ['서울의 파노라마 전망부터 하이엔드 라운지와 클래식 공연장까지,', '대한민국 랜드마크의 가치를 경험하세요.'],
  bodyTop: 1637,
  features: [
    {
      photo: 'bldg-tower-intro-1',
      box: { left: 166, top: 1967, width: 918, height: 531 },
      textX: 1156,
      tops: [2152, 2227, 2329],
      eyebrow: 'SKY & PANORAMA',
      title: '서울을 한눈에 담는 압도적 뷰',
      desc: '구름 위 스카이데크에서 마주하는 짜릿한 도심 파노라마',
    },
    {
      photo: 'bldg-tower-intro-2',
      box: { left: 1091, top: 2740, width: 903, height: 511 },
      textX: 1019,
      tops: [2856, 2931, 3085],
      eyebrow: 'LUXURY & LOUNGE',
      title: '구름 위에서 누리는\n프라이빗 휴식',
      titleLine: 77,
      desc: '한강 뷰와 함께 여유를 만끽하는 최상위 라이프스타일',
      flip: true,
    },
    {
      photo: 'bldg-tower-intro-3',
      box: { left: 166, top: 3504, width: 916, height: 481 },
      textX: 1152,
      tops: [3620, 3690, 3792],
      eyebrow: 'ART & CLASSIC',
      title: '깊은 울림과 예술적 영감의 공간',
      desc: '세계적 수준의 음향으로 완성되는 품격 있는 문화 예술',
    },
  ],
  footer: FOOTER,
  footerTop: 4166,
};

/** The 백화점 pages' shared section copy (잠실 · 청량리 · 건대스타시티). */
const STORE_SECTION_TITLE = '취향과 문화가 만나는 특별한 라이프스타일 공간';
const STORE_SECTION_BODY = [
  '트렌디한 패션과 다양한 브랜드,',
  '맛있는 음식과 즐거운 문화생활까지',
  '롯데백화점에서 일상의 새로운 즐거움을 만나보세요.',
] as const;

/** 청량리 GUI - W013 · 소개 (44:8635; photo rows 67:707, at 166 — see DEPT_INTRO). */
const CHEONGNYANGNI_INTRO: BuildingIntro = {
  height: 4231,
  fade: 'introFadeCheongnyangni',
  heroOpacity: 0.9,
  headline: 'Where Every Moment Becomes Extraordinary.',
  headlineArt: 'bldg-intro-title-moment',
  headlineTop: 763,
  lead: ['당신의 모든 순간이 특별해지는 곳', '롯데 청량리점 입니다.'],
  leadTop: 1167,
  sectionTitle: STORE_SECTION_TITLE,
  sectionTop: 1476,
  sectionBody: STORE_SECTION_BODY,
  bodyTop: 1595,
  features: [
    {
      photo: 'bldg-cheongnyangni-intro-1',
      box: { left: 166, top: 1923, width: 916, height: 588 },
      photoPosition: 'top',
      textX: 1145,
      tops: [2102, 2172, 2274],
      eyebrow: 'SHOPPING & STYLE',
      title: '나만의 취향을 발견하는 공간',
      desc: '다양한 브랜드와 새로운 스타일을 만나는 즐거움',
    },
    {
      photo: 'bldg-cheongnyangni-intro-2',
      box: { left: 1080, top: 2662, width: 914, height: 507 },
      textX: 1030,
      tops: [2801, 2871, 2973],
      eyebrow: 'FOOD & LIFE',
      title: '일상을 채우는 특별한 공간',
      desc: '다채로운 미식과 여유로운 라이프스타일',
      flip: true,
    },
    {
      // The frame repeats the first row's copy here (photo added 2026-12-03, 44:8667).
      photo: 'bldg-cheongnyangni-intro-3',
      box: { left: 166, top: 3280, width: 914, height: 615 },
      textX: 1143,
      tops: [3438, 3508, 3610],
      eyebrow: 'SHOPPING & STYLE',
      title: '나만의 취향을 발견하는 공간',
      desc: '다양한 브랜드와 새로운 스타일을 만나는 즐거움',
    },
  ],
  footer: FOOTER,
  footerTop: 4107,
};

/** 건대스타시티 GUI - W014 · 소개 (21:1687; photo rows 67:557, at 166 — see DEPT_INTRO). */
const STARCITY_INTRO: BuildingIntro = {
  height: 4375,
  fade: 'introFadeStarcity',
  headline: 'Where Every Moment Becomes Extraordinary.',
  headlineArt: 'bldg-intro-title-moment',
  headlineTop: 766,
  lead: ['당신의 모든 순간이 특별해지는 곳', '롯데 건대스타시티점 입니다.'],
  leadTop: 1170,
  sectionTitle: STORE_SECTION_TITLE,
  sectionTop: 1479,
  sectionBody: STORE_SECTION_BODY,
  bodyTop: 1598,
  features: [
    {
      photo: 'bldg-starcity-intro-1',
      box: { left: 166, top: 1920, width: 905, height: 573 },
      photoPosition: 'top',
      textX: 1141,
      tops: [2113, 2188, 2290],
      eyebrow: 'BEAUTY & STYLE',
      title: '나만의 아름다움을 찾는 시간',
      desc: '다채로운 뷰티 브랜드와 트렌디한 스타일 제안',
    },
    {
      photo: 'bldg-starcity-intro-2',
      box: { left: 1072, top: 2676, width: 922, height: 545 },
      photoPosition: 'top',
      textX: 1000,
      tops: [2801, 2871, 2973],
      eyebrow: 'CULTURE & POP-UP',
      title: '일상에 설렘을 더하는 공간',
      desc: '시즌마다 펼쳐지는 색다른 팝업과 도심 속 쉼표',
      flip: true,
    },
    {
      photo: 'bldg-starcity-intro-3',
      box: { left: 166, top: 3370, width: 907, height: 593 },
      textX: 1141,
      tops: [3552, 3622, 3724],
      eyebrow: 'LIFE & LOUNGE',
      title: '여유로운 휴식이 머무는 곳',
      desc: '쇼핑의 여운을 채우는 감각적인 생활 여가 공간',
    },
  ],
  footer: FOOTER,
  footerTop: 4247,
};

/**
 * 롯데시네마 홍대점 GUI - W015 · 소개 (52:60 ~ 52:92, 2026-12-07), 2160 × 4316. Copy as drawn, the
 * lead and section text on the frame's own two lines; row 2's picture is the page's top photo.
 * Photos at 166 from the outer edge like every 소개 page (the frame's 160 — see DEPT_INTRO).
 */
const HONGDAE_INTRO: BuildingIntro = {
  height: 4316,
  fade: 'introFadeHongdae',
  headline: 'Discover a World Beyond the Screen',
  headlineArt: 'bldg-intro-title-discover',
  headlineTop: 911,
  lead: [
    '눈앞에 펼쳐지는 압도적인 스크린, 공간을 가득 채우는 깊이 있는 사운드. 모든',
    '순간이 특별해지는 새로운 영화의 세계를 만나보세요.',
  ],
  leadTop: 1194,
  sectionTitle: '영화와 문화가 어우러지는 곳에서 누리는 특별한 감동',
  sectionTop: 1522,
  sectionBody: [
    '압도적인 사운드의 광음시네마부터 다채로운 영화 콘텐츠와 문화공간까지,',
    '롯데시네마 홍대입구에서 영화 그 이상의 즐거움을 경험하세요.',
  ],
  bodyTop: 1641,
  features: [
    {
      photo: 'bldg-hongdae-intro-1',
      box: { left: 166, top: 1875, width: 914, height: 690 },
      textX: 1144,
      tops: [2108, 2182, 2269],
      eyebrow: 'LIVE CINEMA',
      title: '라이브시네마',
      desc: '영화 속 주인공이 되는 특별한 독립입니다.',
    },
    {
      photo: 'bldg-hero-hongdae',
      box: { left: 1088, top: 2694, width: 906, height: 603 },
      textX: 1011,
      tops: [2825, 2899, 3054],
      eyebrow: 'LUXURY & LOUNGE',
      title: '구름 위에서 누리는\n프라이빗 휴식',
      titleLine: 77,
      desc: '깊고 강렬한 저음과 입체적인 사운드 시스템을 통해 영화 속\n모든 순간을 더욱 생생하게 경험할 수 있는\n음향 특화 상영관입니다.',
      flip: true,
    },
    {
      photo: 'bldg-hongdae-intro-3',
      box: { left: 166, top: 3476, width: 922, height: 537 },
      textX: 1144,
      tops: [3648, 3722, 3820],
      eyebrow: 'ART & CLASSIC',
      title: '인디스페이스',
      /* Three lines as the frame shows them: it types the first break, and its 769-wide box
         wraps the second line once more before '공간입니다.'. */
      desc: '독립영화의 다채로운 이야기와 예술적 가치를 만나며\n새로운 영화 문화를 경험할 수 있는 독립영화 전용\n공간입니다.',
    },
  ],
  footer: FOOTER,
  footerTop: 4166,
};

/* ── 상세 ───────────────────────────────────────────────────────────────────────────────── */

const MALL_BODY =
  '글로벌 SPA 브랜드와 인기 맛집, 아쿠아리움, 시네마, 콘서트홀까지 다채로운 즐길 거리가 가득한 복합 쇼핑몰입니다.';

/** By BuildingGuide.name (lotteBuildingData.ts) — 잠실점 is '롯데백화점 잠실점' since 2026-12-02 (dev 923a6a9). */
const DETAILS: Record<string, BuildingDetail> = {
  '롯데백화점 잠실점': {
    code: 'Dept',
    title: '롯데백화점',
    hero: 'bldg-hero-dept',
    heroOpacity: 0.67,
    fade: 'fadeDept',
    headline: '하이엔드 명품부터 트렌드 패션까지 아우르는 프리미엄 쇼핑 공간',
    body: MALL_BODY,
    buttons: [
      { label: '롯데백화점', key: 'Building_Btn_DeptIntro', icon: 'bldg-ico-intro-dept', size: 360, opensIntro: true },
      { label: '층별안내', key: 'Building_Btn_FloorGuide', icon: 'bldg-ico-floor', size: 362, opensFloors: true },
    ],
    intro: DEPT_INTRO,
    floors: 'DEPT_JAMSIL',
    hotTitle: '지금 가장 핫한 곳은?',
    hotKey: 'Building_Hot_Title',
    spots: [
      {
        name: '에비뉴엘 명품관',
        address: '서울특별시 송파구 올림픽로 300 (롯데월드타워·몰 에비뉴엘 월드타워점)',
        desc: '해외 명품 & 하이랜드 주얼리',
      },
      {
        name: '프리미엄 식품관',
        address: '서울특별시 송파구 올림픽로 300 (에비뉴엘 월드타워점)',
        desc: '푸듴토트 웨이팅 및 디저트 델리',
      },
      {
        name: '키네틱 그라운드',
        address: '서울특별시 송파구 올림픽로 240 (롯데백화점 잠실점 2층)',
        desc: 'K-패션 브랜드와 인기 캐릭터 IP가 모인 트렌디 복합 공간',
      },
    ],
  },
  롯데월드몰: {
    code: 'Mall',
    title: '롯데 월드 몰',
    hero: 'bldg-hero-mall',
    heroOpacity: 0.77,
    fade: 'fadeMall',
    headline: '트렌디한 브랜드부터 아쿠아리움, 콘서트홀까지 즐기는 도심 놀이터',
    body: MALL_BODY,
    buttons: [
      { label: '롯데 몰', key: 'Building_Btn_MallIntro', icon: 'bldg-ico-intro-mall', size: 362, opensIntro: true },
      { label: '층별안내', key: 'Building_Btn_FloorGuide', icon: 'bldg-ico-floor', size: 362, opensFloors: true },
    ],
    intro: MALL_INTRO,
    floors: 'WORLD_MALL',
    hotTitle: '지금 가장 핫한 곳은?',
    hotKey: 'Building_Hot_Title',
    spots: [
      {
        name: '롯데뮤지엄',
        address: '서울특별시 송파구 올림픽로 300 (롯데월드몰 7F)',
        desc: '세계적인 현대미술 기획전을 만나는 도심 속 아트 공간',
      },
      {
        name: '롯데월드 아쿠아리움',
        address: '서울특별시 송파구 올림픽로 240 어드벤처 2층 (실내)',
        desc: '도심 속 바다 생태 체험 & 수중 터널',
      },
      {
        name: '맛집 거리 & 카페',
        address: '서울특별시 송파구 올림픽로 240 어드벤처 2층 (실내)',
        desc: '실내를 가로지르는 짜릿한 롤러코스터',
      },
    ],
  },
  롯데월드: {
    code: 'World',
    title: '롯데 월드 어드벤처',
    hero: 'bldg-hero-world',
    heroOpacity: 0.77,
    fade: 'fadeWorld',
    headline: '실내 어드벤처와 야외 매직아일랜드를 오가는 다이나믹 레저 공간',
    body: "365일 쾌적하게 즐기는 실내 '어드벤처'와 석촌호수 위 낭만적인 야외 '매직아일랜드'가 어우러진 도심형 테마파크입니다.",
    buttons: [
      { label: '지점소개', key: 'Building_Btn_WorldIntro', icon: 'bldg-ico-world-castle', size: 360, opensIntro: true },
      { label: '핵심시설안내', key: 'Building_Btn_KeyFacilities', icon: 'bldg-ico-world-coaster', size: 360, opensFloors: true },
    ],
    intro: WORLD_INTRO,
    floors: 'LOTTE_WORLD',
    hotTitle: '지금 가장 인기있는 곳은?',
    hotKey: 'Building_Hot_Title_Popular',
    spots: [
      {
        name: '매직캐슬',
        address: '서울특별시 송파구 올림픽로 240 (매직아일랜드 야외)',
        desc: '석촌호수 위 동화 속 성에서 펼쳐지는 3D 미디어 맵핑쇼와 포토존',
      },
      {
        name: '후렌치레볼루션',
        address: '서울특별시 송파구 올림픽로 240 어드벤처 2층 (실내)',
        desc: '실내를 가로지르는 짜릿한 롤러코스터',
      },
      {
        name: '아트란티스',
        address: '서울특별시 송파구 올림픽로 240 매직아일랜드 매직캐슬 우측 (야외)',
        desc: '석촌호수 위를 질주하는 초고속 어드벤처',
      },
    ],
  },
  롯데타워: {
    code: 'Tower',
    title: '롯데 월드 타워',
    hero: 'bldg-hero-tower',
    heroOpacity: 0.77,
    fade: 'fadeTower',
    light: true,
    headline: '지상 123층, 555m 높이의 대한민국 대표 랜드마크',
    body: "국내 최고 높이 전망대 '서울스카이'와 럭셔리 호텔 '시그니엘', 프리미엄 오피스가 어우러진 복합 랜드마크입니다.",
    buttons: [
      { label: '서울스카이', key: 'Building_Btn_SeoulSky', icon: 'bldg-ico-seoulsky', size: 356, opensIntro: true },
      { label: '편의.층별안내', key: 'Building_Btn_FacilityFloor', icon: 'bldg-ico-guide', size: 356, opensFloors: true },
    ],
    intro: TOWER_INTRO,
    floors: 'LOTTE_TOWER',
    hotTitle: '지금 가장 핫한 곳은?',
    hotKey: 'Building_Hot_Title',
    spots: [
      {
        name: '서울스카이 전망대',
        address: '서울특별시 송파구 올림픽로 300 (롯데월드타워 117~123층)',
        desc: '국내 최고 높이 유리바닥 스카이테크',
      },
      {
        name: '스카이브릿지 투어',
        address: '서울특별시 송파구 올림픽로 300 (롯데월드타워 117층)',
        desc: '지상 541m 상공의 두 타워 사이 다리를 건너는 야외 체험',
      },
      {
        name: '123 라운지',
        address: '서울특별시 송파구 올림픽로 300 (롯데월드타워 123층)',
        desc: '타워 최상층에서 서울 야경과 함께 즐기는 프리미엄 라운지',
      },
    ],
  },
  /* 청량리 GUI - W013 · 상세 (21:1571). */
  '롯데백화점 청량리점': {
    code: 'Cheongnyangni',
    title: '롯데백화점',
    hero: 'bldg-hero-cheongnyangni',
    heroOpacity: 0.94,
    fade: 'fadeStore',
    light: true,
    headline: '감각적인 쇼핑부터 다채로운 미식까지 일상에 품격을 더하는 프리미엄 쇼핑 공간',
    body: '인기 패션·뷰티 브랜드와 프리미엄 식당가, 시네마까지 머무는 모든 순간이 즐거워지는 복합 문화 공간입니다.',
    buttons: [
      { label: '롯데백화점', key: 'Building_Btn_DeptIntro', icon: 'bldg-ico-intro-dept', size: 360, opensIntro: true },
      { label: '층별안내', key: 'Building_Btn_FloorGuide', icon: 'bldg-ico-floor', size: 357, opensFloors: true },
    ],
    intro: CHEONGNYANGNI_INTRO,
    floors: 'DEPT_CHEONGNYANGNI',
    hotTitle: '지금 가장 핫한 곳은?',
    hotKey: 'Building_Hot_Title',
    spots: [
      {
        name: '7층 프리미엄 식당가',
        address: '서울특별시 동대문구 왕산로 214 (롯데백화점 청량리점 7층)',
        desc: '베이징덕 중식 코스부터 한우 전골까지 즐기는 대표 미식 공간',
      },
      {
        name: '나폴레옹과자점 & 델리 푸드홀',
        address: '서울특별시 동대문구 왕산로 214 (롯데백화점 청량리점 B2층)',
        desc: '서울 3대 ㅉ빵집 베이커리와 다양한 델리 메뉴가 모인 식품관',
      },
      {
        name: '롯데시네마 청량리점',
        address: '서울특별시 동대문구 왕산로 214 (롯데백화점 청량리점 8층)',
        desc: '쇼핑과 식사 후 쾌적하게 영화를 즐기는 멀티프렉스 영화관',
      },
    ],
  },
  /* 건대스타시티 GUI - W014 · 상세 (21:1613). */
  '롯데백화점 건대스타시티점': {
    code: 'StarCity',
    title: '롯데백화점',
    hero: 'bldg-hero-starcity',
    heroOpacity: 0.83,
    fade: 'fadeStore',
    light: true,
    headline: '트렌디한 패션부터 감각적인 미식까지 일상에 활력을 더하는 라이프스타일 공간',
    body: '인기 패션 브랜드와 다이닝 맛집, 대형 서점과 시네마까지 다채로운 즐길 거리가 가득한 복합 쇼핑몰입니다.',
    buttons: [
      { label: '롯데백화점', key: 'Building_Btn_DeptIntro', icon: 'bldg-ico-intro-dept', size: 360, opensIntro: true },
      { label: '층별안내', key: 'Building_Btn_FloorGuide', icon: 'bldg-ico-floor', size: 357, opensFloors: true },
    ],
    intro: STARCITY_INTRO,
    floors: 'DEPT_KONDAE',
    hotTitle: '지금 가장 핫한 곳은?',
    hotKey: 'Building_Hot_Title',
    spots: [
      {
        name: '샤브샤브 & 솥밥 다이닝',
        address: '서울특별시 광진구 능동로 92 (건대 스타시티몰 연결 구역)',
        desc: '프리미엄 샤브샤브 샐러드바와 정갈한 솥밥 맛집이 모인 핫플',
      },
      {
        name: '카페 젠젠(ZENZEN)',
        address: '서울특별시 광진구 능동로 92 (롯데백화점 건대스타시티점 1층)',
        desc: '폭신한 수플레 팬케이크와 스페셜티 커피를 즐기는 인기 카페',
      },
      {
        name: '영풍문고 & 롯데시네마 건대입구',
        address: '서울특별시 광진구 능동로 92 (스타시티몰 B1층.2층)',
        desc: '대형 서점과 프리미엄 영화관이 어우러진 복합 문화 공간',
      },
    ],
  },
  /* 롯데시네마 홍대점 GUI - W015 · 상세 (52:12 ~ 52:55, 2026-12-07). The frame's photo is 1439 tall
     and its headline its own: 90px at −3% in a 1290 box (52:36, y942 ~ 1145), where every other
     building's is 78 in 1249. 핫스팟 and 층별안내 read the server's CINEMA_HONGDAE (kiosk 14). */
  '롯데시네마 홍대입구점': {
    code: 'Hongdae',
    title: '롯데시네마',
    hero: 'bldg-hero-hongdae',
    heroOpacity: 0.77,
    heroHeight: 1439,
    fade: 'fadeCinema',
    light: true,
    headline: '압도적인 사운드와 선명한 스크린으로 완성하는 특별한 영화의 순간',
    body: '홍대입구역과 바로 이어지는 쾌적한 시네마에서 다채로운 문화와 휴식을 함께 즐겨보세요.',
    headlineSize: 90,
    headlineSpacing: -0.03,
    introWidth: 1290,
    /* The frame sets the introduction on one 1284 line at y1194 ~ 1252 (52:37), 49.2 under the
       headline. Centred on the artboard: the frame's headline box sits 11 right of centre (x446),
       its introduction on it (x438). */
    bodyWidth: 1284,
    bodyGap: 49.2,
    introFoot: 1252,
    buttons: [
      /* The frame draws the 백화점 dome here too (the same picture as 건대스타시티's). */
      { label: '롯데시네마', key: 'Building_Btn_CinemaIntro', icon: 'bldg-ico-intro-dept', size: 360, opensIntro: true },
      /* 시설안내, not the frame's 층별안내 (52:51): the user's call, 2026-12-08 — its own sheet row,
         so the other buildings keep Building_Btn_FloorGuide. It opens 롯데 시설안내 (롯데시네마
         홍대점(화장실) 100:324: the server's 시설 rows, kiosk 14), not the plans — the server has
         none for CINEMA_HONGDAE. */
      { label: '시설안내', key: 'Building_Btn_FacilityGuide', icon: 'bldg-ico-floor', size: 357, opensFacilities: true },
    ],
    intro: HONGDAE_INTRO,
    floors: 'CINEMA_HONGDAE',
    hotTitle: '지금 가장 핫한 곳은?',
    hotKey: 'Building_Hot_Title',
    /* As drawn. (The first two cards' addresses look swapped in the frame — 양화로 176 is 와이즈파크's.) */
    spots: [
      {
        name: '홍대 걷고싶은거리 & 레드로드',
        address: '서울특별시 마포구 양화로 176 (동교동)',
        desc: '영화관 건물(와이즈파크)을 나오자마자 바로 이어지는 홍대 메인 스트리트입니다.',
      },
      {
        name: '와이즈파크 홍대점 (동일 건물 쇼핑·다이닝)',
        address: '서울특별시 마포구 어울마당로 일대 (대표 지점: 어울마당로 144 부근)',
        desc: '날씨 걱정 없이 쇼핑부터 카페·다이닝까지 한 번에 즐기는 복합쇼핑몰.',
      },
      {
        name: '연남동 동진시장 & 공방거리',
        address: '서울특별시 마포구 성미산로 198 (연남동)',
        desc: '감각적인 디자인 굿즈샵과 브런치 맛집이 모여 데이트 코스로 인기 높은 골목',
      },
    ],
  },
};

/** The new 건물 상세 for this building (W012 · W013 · W014), or undefined → 건물 안내. */
export const buildingDetail = (guideName: string): BuildingDetail | undefined => DETAILS[guideName];

/* ── Sheet keys (롯데 sheet, Localization_Lotte) ───────────────────────────────────────────────
 * The copy above is the frames' Korean; each piece has a row so the sheet can carry all 8
 * languages. A row the sheet does not have yet shows the Korean here. Multi-line copy is one
 * cell with line breaks. */

export const detailKey = (code: BuildingCode, field: 'Title' | 'Headline' | 'Body'): string => `Building_${code}_${field}`;
export type IntroField = 'Headline' | 'Lead' | 'SectionTitle' | 'SectionBody' | `F${1 | 2 | 3}_${'Eyebrow' | 'Title' | 'Desc'}`;
export const introKey = (code: BuildingCode, field: IntroField): string => `BuildingIntro_${code}_${field}`;
export const FOOTER_KEY = 'Building_Footer';
export const ASK_KEY = 'Building_Ask';
export const SORT_KEY = 'Building_Sort_Popular';
