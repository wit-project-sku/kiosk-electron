import { describe, expect, it } from 'vitest';
import type { LotteFloorGuide, LotteFloorLabel, LotteFloorPin } from '../../../src/shared/types/lotte';
import {
  buildingChips,
  countByName,
  defaultFloor,
  defaultGuide,
  herePin,
  floorChip,
  floorName,
  isNumberPin,
  numberPinFill,
  numberPinRadius,
  searchFloorGuide,
} from '../../../src/layouts/lotte/lotteFloorGuideData';

const label = (id: string, kr: string, en: string): LotteFloorLabel => ({
  id,
  kind: 'shop',
  x: 0.5,
  y: 0.5,
  box: [0.4, 0.4, 0.6, 0.6],
  size: 0.014,
  zoomOnly: false,
  name: { kr, en },
  krText: kr,
  shopNo: null,
});
const pin = (category: string | null, type: string, kr: string, en = kr, size: number | null = 0.03): LotteFloorPin => ({
  category,
  type,
  number: null,
  x: 0.1,
  y: 0.1,
  size,
  labelId: null,
  shopNo: null,
  name: { kr, en },
});
const floor = (f: string, labels: LotteFloorLabel[], pins: LotteFloorPin[] = []) => ({
  floor: f,
  mapUrl: `https://cdn.example/${f}.svg`,
  width: 1820,
  height: 1000,
  labels,
  pins,
});

const MALL: LotteFloorGuide = {
  building: 'WORLD_MALL',
  floors: [
    floor('B1F', [label('B1-1', '나이키', 'NIKE'), label('B1-2', '레고', 'LEGO')], [pin('RESTROOM', 'restroom', '화장실', 'Restroom')]),
    floor('1F', [label('1-1', '나이키 키즈', 'NIKE KIDS')], [pin('RESTROOM', 'restroom', '화장실'), pin('RESTROOM', 'accessible', '장애인 화장실'), pin(null, 'stairs', '계단')]),
  ],
  here: null,
};
const TOWER: LotteFloorGuide = {
  building: 'LOTTE_TOWER',
  floors: [floor('12F', [label('12-1', '레고 하우스', 'LEGO HOUSE')], [pin('ELEVATOR', 'elevator', '엘리베이터')])],
  here: null,
};

describe('floor guide names', () => {
  it('writes basements as the frames do and spells out 매직아일랜드 on the badge', () => {
    expect(floorChip('B1F', 'ko')).toBe('B1');
    expect(floorChip('10F', 'ko')).toBe('10F');
    expect(floorChip('MAGIC', 'ko')).toBe('매직');
    expect(floorName('MAGIC', 'ko')).toBe('매직아일랜드');
    expect(floorName('MAGIC', 'en')).toBe('MAGIC ISLAND');
  });

  it('opens on 1F where there is one, else the lowest floor', () => {
    expect(defaultFloor(MALL)).toBe('1F');
    expect(defaultFloor(TOWER)).toBe('12F');
  });

  it('offers only the chips this building has pins for, in the frames order', () => {
    expect(buildingChips(MALL, 'ko').map((c) => c.label)).toEqual(['화장실']);
    expect(buildingChips(TOWER, 'en').map((c) => c.code)).toEqual(['ELEVATOR']);
  });

  it('counts a category on one floor by name', () => {
    expect(countByName(MALL.floors[1]!.pins.filter((p) => p.category === 'RESTROOM'), 'ko')).toBe(
      '화장실 1곳 · 장애인 화장실 1곳',
    );
  });
});

describe('floor guide search', () => {
  const here = { building: 'WORLD_MALL' as const, floor: '1F' };

  it('turns a chip or facility name into that category', () => {
    expect(searchFloorGuide([MALL, TOWER], '화장실', here)).toEqual({ kind: 'category', code: 'RESTROOM' });
    expect(searchFloorGuide([MALL, TOWER], 'elevators', here)).toEqual({ kind: 'category', code: 'ELEVATOR' });
  });

  it('prefers an exact name, then this building, then this floor', () => {
    const nike = searchFloorGuide([MALL, TOWER], '나이키', here);
    expect(nike).toMatchObject({ kind: 'label', floor: 'B1F', label: { id: 'B1-1' } });
    const lego = searchFloorGuide([MALL, TOWER], 'lego', here);
    expect(lego).toMatchObject({ kind: 'label', building: 'WORLD_MALL', label: { id: 'B1-2' } });
    expect(searchFloorGuide([MALL, TOWER], '레고하우스', here)).toMatchObject({ building: 'LOTTE_TOWER' });
  });

  it('says so when nothing matches', () => {
    expect(searchFloorGuide([MALL], '없는매장', here)).toEqual({ kind: 'none' });
    expect(searchFloorGuide([MALL], '   ', here)).toEqual({ kind: 'none' });
  });
});

describe('floor guide 번호 핀', () => {
  const numbered = (n: number, category: string, labelId: string, y: number): LotteFloorPin => ({
    ...pin(category, category.toLowerCase(), `p${n}`, `p${n}`, null),
    number: n,
    y,
    labelId,
  });
  const named = (id: string, top: number): LotteFloorLabel => ({ ...label(id, id, id), box: [0.05, top, 0.15, top + 0.01] });

  it('tells a numbered place from a facility icon and colours it by category', () => {
    expect(isNumberPin(numbered(3, 'ATTRACTION', 'a', 0.1))).toBe(true);
    expect(isNumberPin(pin('RESTROOM', 'restroom', '화장실'))).toBe(false);
    expect(numberPinFill('FOOD')).toBe('#D6409F');
    expect(numberPinFill(null)).toBe('#5E5955');
  });

  it('reads the radius off the gap down to its name (the median), as a share of the width', () => {
    // 1820 × 1000: gaps of 20, 22 and 40 px → 22 px.
    const f = floor(
      '1F',
      [named('a', 0.12), named('b', 0.122), named('c', 0.14)],
      [numbered(1, 'ATTRACTION', 'a', 0.1), numbered(2, 'FOOD', 'b', 0.1), numbered(3, 'GIFT', 'c', 0.1)],
    );
    expect(numberPinRadius(f) * 1820).toBeCloseTo(22, 5);
    expect(numberPinRadius(floor('2F', [], [])) * 1820).toBeCloseTo(22, 5);
  });
});

describe('현위치 (here)', () => {
  const at = (floor: string, x: number | null = null, y: number | null = null): LotteFloorGuide['here'] => ({ floor, x, y });

  it('opens on the kiosk\'s own floor, and on 1F where the building has no 현위치', () => {
    expect(defaultFloor(MALL)).toBe('1F');
    expect(defaultFloor({ ...MALL, here: at('B1F') })).toBe('B1F');
    // A 현위치 floor without a plan (홍대 10F before its plan arrives) falls back as before.
    expect(defaultFloor({ ...MALL, here: at('10F') })).toBe('1F');
  });

  it('opens the building the kiosk stands in', () => {
    expect(defaultGuide([MALL, TOWER])?.building).toBe('WORLD_MALL');
    expect(defaultGuide([MALL, { ...TOWER, here: at('12F') }])?.building).toBe('LOTTE_TOWER');
    expect(defaultGuide([])).toBeNull();
  });

  it('pins only the kiosk\'s own floor, and only once its spot is set (월드타워 5F: floor only)', () => {
    const cy = { ...MALL, here: at('1F', 0.558, 0.07) };
    expect(herePin(cy, '1F')).toEqual({ x: 0.558, y: 0.07 });
    expect(herePin(cy, 'B1F')).toBeNull();
    expect(herePin({ ...MALL, here: at('1F') }, '1F')).toBeNull();
    expect(herePin(MALL, '1F')).toBeNull();
  });
});
