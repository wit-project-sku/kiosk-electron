import { describe, expect, it } from 'vitest';
import {
  KIOSK_LOCATIONS,
  getKioskLayout,
  getKioskLocation,
  getKioskRegion,
  getKioskTitle,
  isJejuLayout,
  usesGestureCapture,
  usesHeightMeasurement,
} from '@shared/config/kioskLocations';

/**
 * The per-site table decides which server rows a kiosk asks for (region on every v2
 * endpoint) and whether the card-terminal payment agent is started. A wrong row here
 * shows another site's shops or leaves a card terminal dead — so the table is pinned.
 * When a site is added or changed on purpose, update this table in the same commit.
 */
const EXPECTED = {
  W001: { layout: 'INSADONG', region: 'INSADONG_NORTH', hasCardTerminal: false },
  W002: { layout: 'INSADONG', region: 'INSADONG_CENTER', hasCardTerminal: false },
  W003: { layout: 'NAM_INSADONG', region: 'INSADONG_SOUTH', hasCardTerminal: true },
  W004: { layout: 'OSAN', region: 'OSAEK', hasCardTerminal: true },
  W005: { layout: 'HWASEONG', region: 'HWASEONG', hasCardTerminal: true },
  // 2026-10-26 renumber: 제주공항 W008, 여객터미널 W009, 유산본부 W011.
  W008: { layout: 'JEJU_AIRPORT', region: 'JEJU_AIRPORT', hasCardTerminal: true },
  W009: { layout: 'JEJU_AIRPORT', region: 'JEJU_PORT', hasCardTerminal: true },
  W011: { layout: 'JEJU_HERITAGE', region: 'JEJU_HERITAGE', hasCardTerminal: true },
  W012: { layout: 'LOTTE', region: 'LOTTE_WORLD_MALL', hasCardTerminal: true },
  W013: { layout: 'LOTTE', region: 'LOTTE_CHEONGNYANGNI', hasCardTerminal: true },
  // 2026-12-11 renumber (V254): 홍대입구 15 → 14; 건대스타시티점 (the old W014) and KADA W202 left.
  W014: { layout: 'LOTTE', region: 'LOTTE_HONGDAE', hasCardTerminal: true },
  // 2026-12-16 혜화 takes the number 홍대입구 had until V254.
  W015: { layout: 'HYEHWA', region: 'HYEHWA', hasCardTerminal: false },
} as const;

describe('kioskLocations', () => {
  it('has exactly the known sites', () => {
    expect(Object.keys(KIOSK_LOCATIONS).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it.each(Object.entries(EXPECTED))('%s → layout, region and card terminal', (code, want) => {
    const loc = getKioskLocation(code);
    expect(loc.code).toBe(code);
    expect({
      layout: loc.layout,
      region: loc.region,
      hasCardTerminal: loc.hasCardTerminal,
    }).toEqual(want);
    expect(getKioskLayout(code)).toBe(want.layout);
    expect(getKioskRegion(code)).toBe(want.region);
  });

  it('gives every site its own region (two sites never share server rows)', () => {
    const regions = Object.values(KIOSK_LOCATIONS)
      .map((l) => l.region)
      .filter((r) => r !== null);
    expect(new Set(regions).size).toBe(regions.length);
  });

  it('falls back to W001 for an unprovisioned or unknown id', () => {
    expect(getKioskLocation('W999').code).toBe('W001');
    expect(getKioskLocation('').code).toBe('W001');
  });

  it('marks only the 제주 layouts as Jeju', () => {
    const jeju = Object.values(KIOSK_LOCATIONS)
      .filter((l) => isJejuLayout(l.layout))
      .map((l) => l.code)
      .sort();
    expect(jeju).toEqual(['W008', 'W009', 'W011']);
  });
});

describe('auto shots', () => {
  it('runs on 제주 (top-up) and 북인사 (10 on top of visitors) only', () => {
    const auto = Object.values(KIOSK_LOCATIONS)
      .filter((l) => l.autoShotDailyMin !== undefined)
      .map((l) => [l.code, l.autoShotDailyMin, l.autoShotSeparate === true]);
    expect(auto).toEqual([
      ['W001', 10, true],
      ['W008', 10, false],
      ['W009', 10, false],
    ]);
  });
});

describe('usesGestureCapture', () => {
  it('arms the palm gate on 제주 and 롯데 only', () => {
    expect(usesGestureCapture('JEJU_AIRPORT')).toBe(true);
    expect(usesGestureCapture('JEJU_HERITAGE')).toBe(true);
    expect(usesGestureCapture('LOTTE')).toBe(true);
    for (const layout of ['INSADONG', 'NAM_INSADONG', 'OSAN', 'HWASEONG', 'KADA', 'HYEHWA'] as const) {
      expect(usesGestureCapture(layout), layout).toBe(false);
    }
  });
});

describe('usesHeightMeasurement', () => {
  it('runs the ZED on 제주 and 롯데 kiosks only', () => {
    const zed = Object.values(KIOSK_LOCATIONS)
      .filter((l) => usesHeightMeasurement(l.layout))
      .map((l) => l.code)
      .sort();
    expect(zed).toEqual(['W008', 'W009', 'W011', 'W012', 'W013', 'W014']);
  });

  it('never measures where the palm gate is off (no still window to sample)', () => {
    for (const l of Object.values(KIOSK_LOCATIONS)) {
      if (usesHeightMeasurement(l.layout)) expect(usesGestureCapture(l.layout), l.code).toBe(true);
    }
  });
});

describe('getKioskTitle', () => {
  it.each([
    ['W001', 'INSADONG'],
    ['W003', 'INSADONG'],
    ['W004', 'OSAEK MARKET'],
    ['W005', 'HWASEONG S/A'],
    ['W008', 'JEJU'],
    ['W011', 'JEJU'],
    ['W015', 'HYEHWA'],
  ])('%s → %s (matches the layout header)', (id, title) => {
    expect(getKioskTitle(id)).toBe(title);
  });
});
