import { afterEach, describe, expect, it } from 'vitest';
import type { Shop } from '@shared/types/shop';
import { RESTROOM_CATEGORY, isCategory, restroomRoute, useLotteNav } from '@layouts/lotte/lotteNav';
import {
  hasFloorMaps,
  lotteAbout,
  lotteShopsFor,
  lotteSite,
  LOTTE_EAT,
  LOTTE_FACILITY,
} from '@layouts/lotte/lotteSample';
import {
  lotteFacilityRows,
  lotteFacilityShops,
  withLotteFallback,
} from '@layouts/lotte/lotteFacilities';
import { buildingGuides } from '@layouts/lotte/lotteBuildingData';
import { cinemaAbout } from '@layouts/lotte/lotteCinemaAboutData';
import { shopHours, siteFloors } from '@layouts/lotte/lotteCoursePlan';

const OTHER_BRANCHES = /월드몰|월드타워|청량리|건대|스타시티|잠실/;

afterEach(() => useLotteNav.setState({ listCategory: null }));

describe('롯데시네마 홍대입구 (W015) — no floor plans', () => {
  it('sends the home 화장실 to the 시설안내 list on its 화장실 category', () => {
    expect(hasFloorMaps('W015')).toBe(false);
    expect(restroomRoute('W015')).toEqual({ screen: 'help', category: RESTROOM_CATEGORY });
  });

  it('keeps the 층별안내 restroom guide on the sites with plans', () => {
    for (const site of ['W012', 'W013', 'W014'] as const) {
      expect(hasFloorMaps(site), site).toBe(true);
      expect(restroomRoute(site), site).toEqual({ screen: 'restroom', category: null });
    }
  });

  it("matches the server's ordered category key by name", () => {
    expect(isCategory('1-화장실', RESTROOM_CATEGORY)).toBe(true);
    expect(isCategory('6-매표소', RESTROOM_CATEGORY)).toBe(false);
    expect(isCategory('11-식당', '식당')).toBe(true);
  });

  it('carries the chosen category to the list through the nav store', () => {
    useLotteNav.getState().setListCategory(restroomRoute('W015').category);
    expect(useLotteNav.getState().listCategory).toBe('화장실');
  });
});

describe("롯데시네마 홍대입구 (W015) — never another branch's content", () => {
  it("has no sheet facility rows, so the fallback adds none (not 월드몰's)", () => {
    expect(lotteFacilityRows('W015')).toEqual([]);
    expect(lotteFacilityShops('W015')).toEqual([]);
  });

  it('adds no stand-in rows to a server catalogue without 시설안내', () => {
    const server = [
      { id: 1, shopNameKr: '예시 식당', baseCategoryKr: LOTTE_EAT, secondCategoryKr: '1-한식' },
    ] as Shop[];
    const merged = withLotteFallback(server, 'W015');
    expect(merged).toHaveLength(1);
    expect(merged.some((s) => s.baseCategoryKr === LOTTE_FACILITY)).toBe(false);
  });

  it("shows an empty catalogue offline rather than 월드몰's stores", () => {
    expect(lotteShopsFor('W015')).toEqual([]);
    expect(withLotteFallback([], 'W015')).toEqual([]);
  });

  it("keeps 월드몰's sheet rows for 월드몰 and the 월드몰 fallback for a non-롯데 id", () => {
    expect(lotteFacilityRows('W012').length).toBeGreaterThan(0);
    expect(lotteFacilityRows('W001')).toEqual(lotteFacilityRows('W012'));
  });

  it('names only itself on the home, 건물 안내 and 여기는 롯데', () => {
    const site = lotteSite('W015');
    expect(site.title).toBe('롯데시네마 홍대입구');
    expect(site.art).toBeNull();
    const text = JSON.stringify([site, buildingGuides('W015'), lotteAbout('W015')]);
    expect(text).not.toMatch(OTHER_BRANCHES);
    expect(buildingGuides('W015').map((g) => g.name)).toEqual(['롯데시네마 홍대입구']);
  });

  it("leaves out 롯데시네마의 모든 것 (no frame of its own) instead of 잠실's photos", () => {
    expect(cinemaAbout('W015')).toBeNull();
    expect(cinemaAbout('W012')).not.toBeNull();
  });

  it('plans courses from the 10F ticket floor and the building hours', () => {
    expect(siteFloors('W015')).toEqual({ kiosk: '10F', cinema: '10F' });
    expect(shopHours({ openTime: null }, 'W015')).toEqual({ open: 660, close: 1320 });
  });
});

describe('withLotteFallback — store subscription safety', () => {
  it('returns the same array when it has nothing to add (else LotteKiosk re-sets the store forever)', () => {
    const server = [
      { id: 1, shopNameKr: '예시 식당', baseCategoryKr: LOTTE_EAT, secondCategoryKr: '1-한식' },
    ] as Shop[];
    expect(withLotteFallback(server, 'W015')).toBe(server);
    const empty: Shop[] = [];
    expect(withLotteFallback(empty, 'W015')).toBe(empty);
  });
});
