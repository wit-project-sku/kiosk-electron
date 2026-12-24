// The 롯데 phone links: the '롯데' 뭐하지 결과 QR (direction-fe /lotte, all three courses) and the
// 매장 상세 QR (direction-fe /lotte/shop, the 건물 안 길안내 riding in it).
import { describe, expect, it } from 'vitest';
import type { Shop } from '@shared/types/shop';
import { lotteShopPageUrl } from '@layouts/lotte/lotteLinks';
import { lotteCourseUrl } from '@layouts/lotte/lotteCourseLink';
import type { Course } from '@layouts/lotte/lotteCoursePlan';

const ORIGIN = 'https://example.test';
const BASE = `${ORIGIN}/lotte`;
const query = (url: string | null): URLSearchParams => new URLSearchParams((url ?? '').split('?')[1] ?? '');
const shop = (id: number, openTime = '10:30~20:00'): Shop => ({ id, shopNameKr: `매장${id}`, openTime }) as Shop;

const stayCourse: Course = {
  stops: [
    { kind: 'here', at: 17 * 60 + 30, floor: '7F', name: '지금 여기', detail: '키오스크 · 7F' },
    {
      kind: 'place', at: 17 * 60 + 35, floor: 'B2F', name: '명가', detail: '델리 · 40분',
      walk: 3, walkMeters: 120.4, stay: 40, shop: shop(6056), interest: '맛집',
    },
    {
      kind: 'place', at: 18 * 60 + 20, floor: '2F', name: '수집 매장', detail: '· 25분',
      walk: 2, stay: 25, shop: shop(900_004, '10:30~21:30'), interest: 'default',
    },
  ],
  skipped: ['스포츠'],
};

describe('lotteShopPageUrl', () => {
  it('carries the indoor way: kiosk, building, floors, means, points and cell', () => {
    const url = lotteShopPageUrl({
      shopId: 6199,
      kioskId: 'W013',
      lang: 'en',
      origin: ORIGIN,
      indoor: {
        building: 'DEPT_CHEONGNYANGNI',
        fromFloor: '7F',
        toFloor: '3F',
        via: 'ELEVATOR',
        fromVia: { x: 0.21758, y: 0.04144 },
        toVia: { x: 0.935491, y: 0.79696 },
        cellId: '3F-016',
      },
    });
    const q = query(url);
    expect(url).toMatch(/^https:\/\/example\.test\/lotte\/shop\?id=6199&/);
    expect(q.get('k')).toBe('13');
    expect(q.get('l')).toBe('en');
    expect(q.get('ib')).toBe('DEPT_CHEONGNYANGNI');
    expect(q.get('if')).toBe('7F');
    expect(q.get('it')).toBe('3F');
    expect(q.get('iv')).toBe('ELEVATOR');
    expect(q.get('fv')).toBe('0.2176,0.0414');
    expect(q.get('tv')).toBe('0.9355,0.797');
    expect(q.get('ic')).toBe('3F-016');
  });

  it('leaves out the points and cell the server does not have, and ko', () => {
    const q = query(
      lotteShopPageUrl({
        shopId: 1,
        kioskId: 'W012',
        lang: 'ko',
        origin: ORIGIN,
        indoor: { building: 'WORLD_MALL', fromFloor: '5F', toFloor: '5F', via: 'WALK', fromVia: null, toVia: null, cellId: null },
      }),
    );
    expect(q.get('iv')).toBe('WALK');
    expect(q.has('l')).toBe(false);
    expect(q.has('fv')).toBe(false);
    expect(q.has('tv')).toBe(false);
    expect(q.has('ic')).toBe(false);
  });

  it('opens the store alone when there is no way', () => {
    expect(lotteShopPageUrl({ shopId: 6056, kioskId: 'W013', lang: 'ko', origin: ORIGIN })).toBe(
      `${ORIGIN}/lotte/shop?id=6056&k=13`,
    );
  });
});

describe('lotteCourseUrl', () => {
  it('carries a 커스텀 course without a film: picks, stay, distance and the places', () => {
    const q = query(
      lotteCourseUrl(BASE, {
        kioskId: 'W013',
        lang: 'zh-TW' as never,
        kind: 'custom',
        party: 1,
        course: stayCourse,
        meters: 260.6,
        picks: ['맛집', '카페·디저트'],
        stay: 2,
      }),
    );
    expect(q.get('c')).toBe('c');
    expect(q.get('k')).toBe('13');
    expect(q.get('l')).toBe('zh');
    expect(q.get('st')).toBe('2');
    expect(q.get('i')).toBe('0.1');
    expect(q.get('sk')).toBe('7');
    expect(q.get('d')).toBe('261');
    expect(q.get('t')).toBe('1730');
    expect(q.get('f')).toBe('7F.');
    expect(q.has('m')).toBe(false);
    expect(q.get('x')).toBe('6056.1735.40.3.B2F.2000.120.0_900004.1820.25.2.2F.2130..d');
    expect(q.get('n1')).toBe('수집 매장');
  });

  it('marks 롯데 추천 and sends no picks', () => {
    const q = query(
      lotteCourseUrl(BASE, { kioskId: 'W012', lang: 'ko', kind: 'recommend', party: 0, course: { ...stayCourse, skipped: [] }, stay: 1 }),
    );
    expect(q.get('c')).toBe('r');
    expect(q.has('i')).toBe(false);
    expect(q.has('sk')).toBe(false);
    expect(q.has('l')).toBe(false);
  });

  it('keeps the 영화 fields on a movie course', () => {
    const q = query(
      lotteCourseUrl(BASE, {
        kioskId: 'W013',
        lang: 'ko',
        kind: 'movie',
        when: 'before',
        party: 2,
        course: stayCourse,
        movie: { title: '하얼빈', runtimeMin: 114 },
        session: { start: '19:15', end: '21:09', screen: '6관', format: '', seatsLeft: null, seatsTotal: null },
        picks: ['맛집'],
      }),
    );
    expect(q.get('c')).toBe('m');
    expect(q.get('w')).toBe('b');
    expect(q.get('m')).toBe('하얼빈');
    expect(q.get('r')).toBe('114');
    expect(q.get('s')).toBe('1915');
    expect(q.get('h')).toBe('6');
    expect(q.get('f')).toBe('7F.7F');
    expect(q.has('st')).toBe(false);
  });

  it('draws no link for a movie course without its film, or without a base', () => {
    expect(lotteCourseUrl(BASE, { kioskId: 'W013', lang: 'ko', kind: 'movie', party: 0, course: stayCourse })).toBeNull();
    expect(lotteCourseUrl(null, { kioskId: 'W013', lang: 'ko', kind: 'custom', party: 0, course: stayCourse })).toBeNull();
  });
});
