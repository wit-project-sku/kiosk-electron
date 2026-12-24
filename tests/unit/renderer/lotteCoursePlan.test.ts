import { describe, expect, it } from 'vitest';
import type { Shop } from '../../../src/shared/types/shop';
import {
  courseFromServer,
  courseTiles,
  interestOf,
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

describe('즐길 거리 (interests)', () => {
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
        noPlaceBefore: false,
        noPlaceAfter: false,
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
  });

  it('names the film rows from the session picked (MOVIE)', () => {
    const course = courseFromServer(
      {
        available: true,
        reason: null,
        totalMinutes: 200,
        totalMeters: 100,
        unmetInterests: [],
        noPlaceBefore: true,
        noPlaceAfter: false,
        stops: [
          { kind: 'HERE', shopId: null, name: '', secondCategory: null, floor: '5F', interest: null, arriveAt: '13:55', leaveAt: '13:55', stayMinutes: 0, moveMinutes: 0, moveMeters: 0 },
          { kind: 'ENTER', shopId: null, name: '', secondCategory: null, floor: '5F', interest: null, arriveAt: '16:05', leaveAt: '16:05', stayMinutes: 0, moveMinutes: 2, moveMeters: 50 },
          { kind: 'MOVIE', shopId: null, name: '', secondCategory: null, floor: '5F', interest: null, arriveAt: '16:15', leaveAt: '18:13', stayMinutes: 118, moveMinutes: 0, moveMeters: 0 },
          { kind: 'PLACE', shopId: 3, name: '서버 이름', secondCategory: '1-한식', floor: '6F', interest: '맛집', arriveAt: '18:15', leaveAt: '19:05', stayMinutes: 50, moveMinutes: 2, moveMeters: 50 },
        ],
      },
      SHOPS,
      undefined,
      { movie: MOVIE, session: { start: '16:15', end: '18:13', screen: '2관', format: '', seatsLeft: null, seatsTotal: null } },
    );
    expect(course.stops.map((s) => s.kind)).toEqual(['here', 'enter', 'movie', 'place']);
    expect(course.stops[1]).toMatchObject({ name: '상영관 입장', detail: '2관 · 상영 10분 전 도착', walk: 2, walkMeters: 50 });
    expect(course.stops[2]).toMatchObject({ name: '예시 영화 B', at: toMin('16:15'), detail: '16:15 ~ 18:13 · 118분' });
  });

  it('leaves the film rows out without the session', () => {
    const course = courseFromServer(
      {
        available: true,
        reason: null,
        totalMinutes: 0,
        totalMeters: 0,
        unmetInterests: [],
        noPlaceBefore: false,
        noPlaceAfter: false,
        stops: [
          { kind: 'HERE', shopId: null, name: '', secondCategory: null, floor: '5F', interest: null, arriveAt: '13:55', leaveAt: '13:55', stayMinutes: 0, moveMinutes: 0, moveMeters: 0 },
          { kind: 'MOVIE', shopId: null, name: '', secondCategory: null, floor: '5F', interest: null, arriveAt: '16:15', leaveAt: '18:13', stayMinutes: 118, moveMinutes: 0, moveMeters: 0 },
        ],
      },
      SHOPS,
    );
    expect(course.stops.map((s) => s.kind)).toEqual(['here']);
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
