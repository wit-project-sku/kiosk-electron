import { describe, expect, it } from 'vitest';
import type { Shop } from '../../../src/shared/types/shop';
import {
  ENTER_BEFORE_MIN,
  courseFromServer,
  courseTiles,
  hasInterest,
  interestOf,
  planCourse,
  planStay,
  shopHours,
  toMin,
} from '../../../src/layouts/lotte/lotteCoursePlan';

/** Minimal Shop rows — only the fields the planner reads. */
const shop = (
  id: number,
  name: string,
  base: string,
  second: string,
  floor: string,
  openTime = '',
): Shop =>
  ({
    id,
    shopNameKr: name,
    baseCategoryKr: base,
    secondCategoryKr: second,
    addressKr: `서울 롯데월드몰 ${floor}`,
    openTime,
  }) as unknown as Shop;

const SHOPS: Shop[] = [
  shop(1, '예시 카페', '롯데 뭐먹지', '7-카페·베이커리', 'B1', 'Open> 10:30~22:00'),
  shop(2, '예시 매장', '롯데 뭐사지', '2-컨템포러리', '2F', 'Open> Mon~Sun 10:30-20:00'),
  shop(3, '예시 식당', '롯데 뭐먹지', '1-한식', '6F', 'Open> 10:30~23:00'),
  shop(4, '늦게 여는 바', '롯데 뭐먹지', '1-한식', '6F', 'Open> 18:00~02:00'),
];

const MOVIE = { title: '예시 영화 B', runtimeMin: 122 };
const at = (hm: string): Date => {
  const d = new Date(2026, 10, 18);
  d.setHours(Number(hm.slice(0, 2)), Number(hm.slice(3)));
  return d;
};

describe('shopHours', () => {
  it('reads both hour formats in the collected data', () => {
    expect(shopHours({ openTime: 'Open> 10:30~22:00' }, 'W012')).toEqual({ open: 630, close: 1320 });
    expect(shopHours({ openTime: 'Open> Mon~Sun 10:30-20:00' }, 'W013')).toEqual({ open: 630, close: 1200 });
    expect(shopHours({ openTime: 'Open> 10:30~20:00 (금,토,일 30분 연장영업)' }, 'W012').close).toBe(1200);
  });

  it("falls back to the site's own hours when a shop has none", () => {
    expect(shopHours({ openTime: '' }, 'W012')).toEqual({ open: 630, close: 1320 });
    expect(shopHours({ openTime: null }, 'W014')).toEqual({ open: 630, close: 1200 });
  });
});

describe('planCourse', () => {
  const session = { start: '19:15', end: '21:17', screen: '2관', format: '2D', seatsLeft: 10, seatsTotal: 220 };

  it('fits the before-stops between now and 상영관 입장, then the film, then dinner', () => {
    const c = planCourse({ shops: SHOPS, kioskId: 'W012', movie: MOVIE, session, when: 'both', party: 1, now: at('17:40') });
    const kinds = c.stops.map((s) => s.kind);
    expect(kinds[0]).toBe('here');
    expect(kinds).toContain('enter');
    expect(kinds.indexOf('movie')).toBe(kinds.indexOf('enter') + 1);
    const enter = c.stops.find((s) => s.kind === 'enter')!;
    expect(enter.at).toBe(toMin('19:15') - ENTER_BEFORE_MIN);
    // every before-stop ends before the walk to the cinema
    for (const s of c.stops.slice(1, kinds.indexOf('enter'))) expect(s.at).toBeLessThan(enter.at);
    expect(c.stops.at(-1)!.open).toMatch(/^상영 후에도 영업/);
  });

  it('only suggests places that are open when the visitor arrives', () => {
    const c = planCourse({ shops: SHOPS, kioskId: 'W012', movie: MOVIE, session, when: 'both', party: 1, now: at('17:40') });
    for (const s of c.stops.filter((x) => x.kind === 'place')) {
      const h = shopHours(s.shop!, 'W012');
      expect(s.at).toBeGreaterThanOrEqual(h.open);
    }
  });

  it('leaves the after half empty when nothing is open after a late film', () => {
    const late = { ...session, start: '22:30', end: '00:32' };
    const c = planCourse({ shops: SHOPS.slice(0, 3), kioskId: 'W012', movie: MOVIE, session: late, when: 'after', party: 1, now: at('22:00') });
    expect(c.emptyAfter).toBe(true);
    expect(c.stops.some((s) => s.kind === 'place')).toBe(false);
  });

  it('gives a 3~4명 party longer at the table', () => {
    const solo = planCourse({ shops: SHOPS, kioskId: 'W012', movie: MOVIE, session, when: 'after', party: 0, now: at('17:40') });
    const group = planCourse({ shops: SHOPS, kioskId: 'W012', movie: MOVIE, session, when: 'after', party: 2, now: at('17:40') });
    expect(group.afterMinutes).toBeGreaterThan(solo.afterMinutes);
  });
});

describe('즐길 거리 (interests)', () => {
  const session = { start: '19:15', end: '21:17', screen: '2관', format: '2D', seatsLeft: 10, seatsTotal: 220 };
  const withAi = (s: Shop, ai: string): Shop => ({ ...s, aiCategoryKr: ai }) as Shop;
  const PICK_SHOPS: Shop[] = [
    withAi(shop(11, '예시 카페', '롯데 뭐먹지', '7-카페·베이커리', 'B1F', 'Open> 10:30~22:00'), '카페·디저트'),
    withAi(shop(12, '예시 뷰티', '롯데 뭐사지', '6-뷰티', 'B1F', 'Open> 10:30~22:00'), '뷰티'),
    withAi(shop(13, '예시 식당', '롯데 뭐먹지', '1-한식', '5F', 'Open> 10:30~22:00'), '맛집'),
    shop(14, '롯데월드 아쿠아리움', '롯데 시설안내', '7-문화·편의', 'B1F', '10:00~20:00'),
  ];

  it("reads the server's aiCategoryKr, else the sheet's rule", () => {
    expect(interestOf(PICK_SHOPS[1]!)).toBe('뷰티');
    expect(interestOf(shop(20, '예시', '롯데 뭐사지', '7-레저·스포츠', '3F'))).toBe('스포츠');
    expect(interestOf(PICK_SHOPS[3]!)).toBe('문화');
    expect(interestOf(shop(21, '롯데시네마', '롯데 시설안내', '7-문화·편의', '5F'))).toBeNull();
    expect(interestOf(shop(22, '화장실', '롯데 시설안내', '1-화장실', '5F'))).toBeNull();
  });

  it('knows which 즐길 거리 a site has no place for (영화 always counts)', () => {
    expect(hasInterest(PICK_SHOPS, '뷰티')).toBe(true);
    expect(hasInterest(PICK_SHOPS, '키즈')).toBe(false);
    expect(hasInterest([], '영화')).toBe(true);
  });

  it('puts the picks in, in the order picked, and says which pick each stop is for', () => {
    const c = planCourse({
      shops: PICK_SHOPS, kioskId: 'W012', movie: MOVIE, session, when: 'before', party: 1,
      now: at('17:20'), interests: ['뷰티', '카페·디저트'],
    });
    const places = c.stops.filter((s) => s.kind === 'place');
    expect(places.map((s) => s.interest)).toEqual(['뷰티', '카페·디저트']);
    expect(places[0]!.detail).toMatch(/25분/);
    expect(places[1]!.detail).toMatch(/40분/);
    expect(c.skipped).toEqual([]);
  });

  it('carries a pick that does not fit before the film into the after half', () => {
    // 18:20 → 입장 19:05: the 40-minute cafe would end 19:03 plus the walk up — too late; the
    // 25-minute browse fits. After a 90-minute film (ends 20:45) the cafe fits before 22:00.
    const c = planCourse({
      shops: PICK_SHOPS, kioskId: 'W012', movie: { title: '짧은 영화', runtimeMin: 90 }, session, when: 'both', party: 1,
      now: at('18:20'), interests: ['카페·디저트', '뷰티'],
    });
    const enterIdx = c.stops.findIndex((s) => s.kind === 'enter');
    const beforeStops = c.stops.slice(0, enterIdx).filter((s) => s.kind === 'place');
    expect(beforeStops.map((s) => s.interest)).toEqual(['뷰티']);
    const afterStops = c.stops.slice(enterIdx).filter((s) => s.kind === 'place');
    expect(afterStops.map((s) => s.interest)).toEqual(['카페·디저트']);
  });

  it('fills a half no pick fits the default way, and lists the picks left out', () => {
    // The aquarium closes at 20:00 — shut when a 90-minute film ends at 20:45.
    const c = planCourse({
      shops: PICK_SHOPS, kioskId: 'W012', movie: { title: '짧은 영화', runtimeMin: 90 }, session, when: 'after', party: 1,
      now: at('18:30'), interests: ['문화'],
    });
    const places = c.stops.filter((s) => s.kind === 'place');
    expect(places.length).toBeGreaterThan(0);
    expect(places.every((s) => s.interest === 'default')).toBe(true);
    expect(c.skipped).toEqual(['문화']);
  });

  it('never plans 영화 as a stop and keeps the default course when nothing is picked', () => {
    const plain = planCourse({ shops: PICK_SHOPS, kioskId: 'W012', movie: MOVIE, session, when: 'both', party: 1, now: at('17:20') });
    const movieOnly = planCourse({
      shops: PICK_SHOPS, kioskId: 'W012', movie: MOVIE, session, when: 'both', party: 1, now: at('17:20'), interests: ['영화'],
    });
    expect(movieOnly.stops).toEqual(plain.stops);
    expect(plain.stops.every((s) => s.interest === undefined)).toBe(true);
    expect(movieOnly.skipped).toEqual([]);
  });
});

describe('planStay', () => {
  const places = (c: ReturnType<typeof planStay>) => c.stops.filter((x) => x.kind === 'place');

  it('starts at the kiosk and keeps every place inside the 머무를 시간', () => {
    const c = planStay({ shops: SHOPS, kioskId: 'W012', stay: 1, party: 2, now: at('15:00') });
    expect(c.stops[0]?.kind).toBe('here');
    expect(c.stops.some((x) => x.kind === 'movie' || x.kind === 'enter')).toBe(false);
    const last = places(c).at(-1)!;
    expect(last.at + (last.stay ?? 0)).toBeLessThanOrEqual(toMin('15:00') + 120);
  });

  it('opens with a coffee off mealtimes and with a meal at lunch', () => {
    const afternoon = planStay({ shops: SHOPS, kioskId: 'W012', stay: 3, party: 2, now: at('15:00') });
    expect(places(afternoon)[0]?.name).toBe('예시 카페');
    const lunch = planStay({ shops: SHOPS, kioskId: 'W012', stay: 3, party: 2, now: at('12:00') });
    expect(places(lunch)[0]?.name).toBe('예시 식당');
  });

  it('puts the picks first, in their order, and caps the places per 머무를 시간', () => {
    const c = planStay({ shops: SHOPS, kioskId: 'W012', stay: 0, party: 1, now: at('15:00'), interests: ['맛집', '카페·디저트'] });
    expect(places(c).map((x) => x.interest)).toEqual(['맛집']);
    expect(places(c).length).toBeLessThanOrEqual(2);
  });
});

describe('courseFromServer', () => {
  it('turns the server plan into place rows on this site\'s shops, keeping its walks', () => {
    const course = courseFromServer(
      {
        available: true,
        reason: null,
        totalMinutes: 94,
        totalMeters: 100,
        unmetInterests: ['키즈'],
        stops: [
          { kind: 'HERE', shopId: null, name: '', secondCategory: null, floor: '5F', interest: null, arriveAt: '13:00', leaveAt: '13:00', stayMinutes: 0, moveMinutes: 0, moveMeters: 0 },
          { kind: 'PLACE', shopId: 3, name: '서버 이름', secondCategory: '1-한식', floor: '6F', interest: '맛집', arriveAt: '13:02', leaveAt: '13:52', stayMinutes: 50, moveMinutes: 2, moveMeters: 50 },
          { kind: 'PLACE', shopId: 999, name: '없는 매장', secondCategory: '7-카페·베이커리', floor: 'B1', interest: null, arriveAt: '13:54', leaveAt: '14:34', stayMinutes: 40, moveMinutes: 2, moveMeters: 50 },
        ],
      },
      SHOPS,
    );
    expect(course.stops.map((s) => s.kind)).toEqual(['here', 'place', 'place']);
    expect(course.stops[1]).toMatchObject({ name: '예시 식당', at: toMin('13:02'), stay: 50, walk: 2, walkMeters: 50, interest: '맛집' });
    expect(course.stops[1]!.shop?.id).toBe(3);
    expect(course.stops[2]).toMatchObject({ name: '없는 매장', detail: '카페·베이커리 · 40분' });
    expect(course.stops[2]!.shop).toBeUndefined();
    expect(course.skipped).toEqual(['키즈']);
    expect(course.emptyBefore).toBe(false);
  });
});

describe('courseTiles', () => {
  it('keeps every tile but 영화 on while there is no answer', () => {
    const tiles = courseTiles(null);
    expect(tiles).toHaveLength(11);
    expect(tiles.some((t) => t.interest === '영화' || t.off)).toBe(false);
  });

  it("follows the server's order and flags, skips names it does not know, keeps the rest on at the end", () => {
    const tiles = courseTiles([
      { interest: '뷰티', enabled: false },
      { interest: '맛집', enabled: true },
      { interest: '새 분류', enabled: true },
      { interest: '영화', enabled: true },
    ]);
    expect(tiles.slice(0, 2)).toEqual([
      { interest: '뷰티', off: true },
      { interest: '맛집', off: false },
    ]);
    expect(tiles).toHaveLength(11);
    expect(tiles.filter((t) => t.off).map((t) => t.interest)).toEqual(['뷰티']);
  });
});
