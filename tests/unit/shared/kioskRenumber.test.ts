import { describe, expect, it } from 'vitest';
import { migrateStoredSite } from '@shared/config/kioskRenumber';
import { sheetSiteOf } from '@shared/config/kioskLocations';

const fresh = { jejuShifted: true, v224Shifted: true, testRigShifted: true };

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
      }).kioskId,
    ).toBe('W011');
    // …and a 2026-10-26-era 제주공항 W008 (jeju flag set) stays 제주공항.
    expect(
      migrateStoredSite({
        kioskId: 'W008',
        jejuShifted: true,
        v224Shifted: false,
        testRigShifted: false,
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
      }).kioskId,
    ).toBe('W007');
    // A pre-2026-10-26 여객터미널 (old W007) still becomes W009.
    expect(
      migrateStoredSite({
        kioskId: 'W007',
        jejuShifted: false,
        v224Shifted: false,
        testRigShifted: false,
      }).kioskId,
    ).toBe('W009');
  });
});

describe('sheetSiteOf — the content sheets keep their pre-V224 row suffixes', () => {
  it('maps 유산본부 and 롯데 to the sheet suffix and passes other sites through', () => {
    expect(sheetSiteOf('W011')).toBe('W010');
    expect(sheetSiteOf('W012')).toBe('W011');
    expect(sheetSiteOf('W013')).toBe('W012');
    expect(sheetSiteOf('W014')).toBe('W013');
    // W015 홍대입구 is a copy of W014 and reads its rows until the sheet has its own (2026-12-07).
    expect(sheetSiteOf('W015')).toBe('W013');
    expect(sheetSiteOf('W008')).toBe('W008');
    expect(sheetSiteOf('W999')).toBe('W999');
  });
});
