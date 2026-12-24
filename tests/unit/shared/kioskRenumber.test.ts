import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  JEJU_ID_SHIFT_FLAG,
  LOTTE_ID_SHIFT_FLAG,
  TEST_RIG_ID_SHIFT_FLAG,
  V224_ID_SHIFT_FLAG,
  migrateStoredSite,
} from '@shared/config/kioskRenumber';
import { sheetSiteOf } from '@shared/config/kioskLocations';

const fresh = { jejuShifted: true, v224Shifted: true, testRigShifted: true, lotteShifted: true };

describe('kiosk renumber — stored site codes', () => {
  it('moves 유산본부 W010 → W011 and 롯데 W011~W013 → W012~W014 once (V224)', () => {
    const cases: Array<[string, string]> = [
      ['W010', 'W011'],
      ['W011', 'W012'],
      ['W012', 'W013'],
      ['W013', 'W014'],
    ];
    for (const [from, to] of cases) {
      const r = migrateStoredSite({
        kioskId: from,
        jejuShifted: true,
        v224Shifted: false,
        testRigShifted: true,
        lotteShifted: true,
      });
      expect(r.kioskId, from).toBe(to);
      expect(r.changed).toEqual(['kioskId']);
    }
  });

  it('leaves every other site alone', () => {
    for (const code of ['W001', 'W004', 'W007', 'W008', 'W009', 'W201', 'W202']) {
      expect(
        migrateStoredSite({
          kioskId: code,
          jejuShifted: true,
          v224Shifted: false,
          testRigShifted: false,
          lotteShifted: true,
        }),
      ).toEqual({
        kioskId: code,
        previewSite: undefined,
        changed: [],
      });
    }
  });

  it('never moves a code twice — the flag says it is already new', () => {
    expect(migrateStoredSite({ kioskId: 'W011', ...fresh }).kioskId).toBe('W011');
    expect(migrateStoredSite({ kioskId: 'W012', previewSite: 'W013', ...fresh })).toMatchObject({
      kioskId: 'W012',
      previewSite: 'W013',
      changed: [],
    });
  });

  it('moves a test kiosk preview site too, keeping its identity', () => {
    expect(
      migrateStoredSite({
        kioskId: 'W007',
        previewSite: 'W011',
        jejuShifted: true,
        v224Shifted: false,
        testRigShifted: true,
        lotteShifted: true,
      }),
    ).toEqual({ kioskId: 'W007', previewSite: 'W012', changed: ['previewSite'] });
  });

  it('chains both renumbers for a PC provisioned before 2026-10-26 (old 유산본부 W008)', () => {
    expect(
      migrateStoredSite({
        kioskId: 'W008',
        jejuShifted: false,
        v224Shifted: false,
        testRigShifted: false,
        lotteShifted: true,
      }).kioskId,
    ).toBe('W011');
    // …and a 2026-10-26-era 제주공항 W008 (jeju flag set) stays 제주공항.
    expect(
      migrateStoredSite({
        kioskId: 'W008',
        jejuShifted: true,
        v224Shifted: false,
        testRigShifted: false,
        lotteShifted: true,
      }).kioskId,
    ).toBe('W008');
  });

  it('moves the office test rig W200 → W007 once, keeping its preview site (2026-11-30)', () => {
    expect(
      migrateStoredSite({
        kioskId: 'W200',
        previewSite: 'W008',
        jejuShifted: true,
        v224Shifted: true,
        testRigShifted: false,
        lotteShifted: true,
      }),
    ).toEqual({ kioskId: 'W007', previewSite: 'W008', changed: ['kioskId'] });
    expect(migrateStoredSite({ kioskId: 'W200', ...fresh }).kioskId).toBe('W200');
  });

  it('never turns the new W007 into 여객터미널 — the 제주 move runs before W200 → W007', () => {
    // A test rig that never stored the 제주 flag: W200 is not a 제주 code, so it ends at W007.
    expect(
      migrateStoredSite({
        kioskId: 'W200',
        jejuShifted: false,
        v224Shifted: false,
        testRigShifted: false,
        lotteShifted: true,
      }).kioskId,
    ).toBe('W007');
    // A pre-2026-10-26 여객터미널 (old W007) still becomes W009.
    expect(
      migrateStoredSite({
        kioskId: 'W007',
        jejuShifted: false,
        v224Shifted: false,
        testRigShifted: false,
        lotteShifted: true,
      }).kioskId,
    ).toBe('W009');
  });
});

describe('kiosk renumber — 롯데 2026-12-11 (V254): 홍대입구 15 → 14, 건대 14 → 203', () => {
  const before = { ...fresh, lotteShifted: false };

  it('moves 홍대입구 W015 → W014, kiosk and preview site alike', () => {
    expect(migrateStoredSite({ kioskId: 'W015', ...before })).toEqual({
      kioskId: 'W014',
      previewSite: undefined,
      changed: ['kioskId'],
    });
    expect(migrateStoredSite({ kioskId: 'W007', previewSite: 'W015', ...before })).toEqual({
      kioskId: 'W007',
      previewSite: 'W014',
      changed: ['previewSite'],
    });
  });

  it('never turns a stored 건대 W014 into 홍대입구: the kiosk keeps its server number as W203', () => {
    expect(migrateStoredSite({ kioskId: 'W014', ...before })).toEqual({
      kioskId: 'W203',
      previewSite: undefined,
      changed: ['kioskId'],
    });
  });

  it('drops a test kiosk preview of 건대 (falls back to the default preview site)', () => {
    expect(migrateStoredSite({ kioskId: 'W007', previewSite: 'W014', ...before })).toEqual({
      kioskId: 'W007',
      previewSite: undefined,
      changed: ['previewSite'],
    });
  });

  it('sends a pre-V224 건대 (W013) through both moves to W203, not to 홍대입구', () => {
    const preV224 = { ...before, v224Shifted: false };
    expect(migrateStoredSite({ kioskId: 'W013', ...preV224 }).kioskId).toBe('W203');
    expect(migrateStoredSite({ kioskId: 'W007', previewSite: 'W013', ...preV224 })).toMatchObject({
      previewSite: undefined,
      changed: ['previewSite'],
    });
    // …while a pre-V224 청량리 (W012) still ends at W013.
    expect(migrateStoredSite({ kioskId: 'W012', ...preV224 }).kioskId).toBe('W013');
  });

  it('leaves the other 롯데 sites alone and never moves a code twice', () => {
    for (const code of ['W012', 'W013']) {
      expect(migrateStoredSite({ kioskId: code, ...before }).changed).toEqual([]);
    }
    // Flag stored: W014 is already 홍대입구.
    expect(migrateStoredSite({ kioskId: 'W014', previewSite: 'W014', ...fresh })).toMatchObject({
      kioskId: 'W014',
      previewSite: 'W014',
      changed: [],
    });
  });
});

describe('kiosk renumber — W015 is 혜화 since 2026-12-16', () => {
  it('keeps a 혜화 PC (and a preview of it) once the flags are stored', () => {
    expect(migrateStoredSite({ kioskId: 'W015', previewSite: 'W015', ...fresh })).toEqual({
      kioskId: 'W015',
      previewSite: 'W015',
      changed: [],
    });
  });

  // A flagless W015 still reads as the old 홍대입구, so whatever writes a site must write every flag.
  it.each(['provision-kiosk.ps1', 'scripts/provision-kiosk.mjs'])('%s writes every flag', (file) => {
    const script = readFileSync(resolve(process.cwd(), file), 'utf-8');
    for (const flag of [
      JEJU_ID_SHIFT_FLAG,
      V224_ID_SHIFT_FLAG,
      TEST_RIG_ID_SHIFT_FLAG,
      LOTTE_ID_SHIFT_FLAG,
    ])
      expect(script, flag).toContain(flag);
  });
});

describe('sheetSiteOf — the 제주 sheet keeps its pre-V224 row suffix', () => {
  it('maps 유산본부 to the sheet suffix and passes other sites through', () => {
    expect(sheetSiteOf('W011')).toBe('W010');
    // The 롯데 sheet's site rows carry the sites' own codes since 2026-12-07.
    expect(sheetSiteOf('W012')).toBe('W012');
    expect(sheetSiteOf('W013')).toBe('W013');
    expect(sheetSiteOf('W014')).toBe('W014');
    expect(sheetSiteOf('W008')).toBe('W008');
    expect(sheetSiteOf('W999')).toBe('W999');
  });
});
