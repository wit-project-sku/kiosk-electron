/**
 * One-shot moves of a machine's stored site code after the server renumbered its
 * kiosks. Each runs once — while its flag is absent in kiosk-config.json — and
 * then the flag is stored, so a code that is already new is never moved again.
 * A fresh setup (applySetup) or a site switch writes both flags itself.
 *
 *  - `jejuIdShift202610` — the 2026-10-26 renumber (V201): 제주 W006·W007·W008 →
 *    W008·W009·W010.
 *  - `kioskIdShift202611` — the 2026-11-25 renumber (V224): 세계자연유산본부
 *    W010 → W011, 롯데 W011·W012·W013 → W012·W013·W014. Kiosk 10 is now the
 *    HQ 1-monitor PC, not a site. Also moves a test kiosk's `previewSite`.
 *
 *  - `testRigIdShift202611` — the 2026-11-30 renumber (V232 / prod V215_2): the
 *    office test rig (HQ 2-monitor PC) W200 → W007. Its identity only — a
 *    `previewSite` is always a venue, never W200.
 *
 *  - `lotteIdShift202612` — the 2026-12-11 renumber (V254): 롯데시네마 홍대입구
 *    W015 → W014, and 롯데백화점 건대스타시티점 — the W014 before it — leaves
 *    the app (server kiosk 203, not installed). A machine that was 건대 keeps
 *    its server number as W203 (no site in the table, so it draws the default
 *    layout) rather than turning into 홍대입구; a test kiosk previewing 건대
 *    drops the preview and falls back to the default one (testRig.ts).
 *
 * W015 itself is 혜화 since 2026-12-16 — a different site from the 홍대입구 moved above. Only
 * the flag tells the two apart, so anything that writes a site must write every flag.
 *
 * They chain in order, so a machine provisioned before 2026-10-26 as the old
 * 유산본부 code (W008) ends at W011, and a pre-V224 건대 (W013) ends at W203.
 */

export const JEJU_ID_SHIFT_FLAG = 'jejuIdShift202610';
export const V224_ID_SHIFT_FLAG = 'kioskIdShift202611';
export const TEST_RIG_ID_SHIFT_FLAG = 'testRigIdShift202611';
export const LOTTE_ID_SHIFT_FLAG = 'lotteIdShift202612';

export const JEJU_ID_SHIFT: Readonly<Record<string, string>> = {
  W006: 'W008',
  W007: 'W009',
  W008: 'W010',
};

export const V224_ID_SHIFT: Readonly<Record<string, string>> = {
  W010: 'W011',
  W011: 'W012',
  W012: 'W013',
  W013: 'W014',
};

export const TEST_RIG_ID_SHIFT: Readonly<Record<string, string>> = {
  W200: 'W007',
};

/** 건대스타시티점's old code → its server number (203); not a site the app has. */
const STARCITY_RETIRED = 'W203';

export const LOTTE_ID_SHIFT: Readonly<Record<string, string>> = {
  W014: STARCITY_RETIRED,
  W015: 'W014',
};

export interface StoredSite {
  kioskId: string;
  previewSite?: string;
  jejuShifted: boolean;
  v224Shifted: boolean;
  testRigShifted: boolean;
  lotteShifted: boolean;
}

/**
 * What the stored config should become. `changed` lists the keys to write back —
 * a `previewSite` that became undefined is to be removed.
 */
export function migrateStoredSite(stored: StoredSite): {
  kioskId: string;
  previewSite?: string;
  changed: ReadonlyArray<'kioskId' | 'previewSite'>;
} {
  let kioskId = stored.kioskId;
  let previewSite = stored.previewSite;
  if (!stored.jejuShifted) kioskId = JEJU_ID_SHIFT[kioskId] ?? kioskId;
  if (!stored.v224Shifted) {
    kioskId = V224_ID_SHIFT[kioskId] ?? kioskId;
    if (previewSite) previewSite = V224_ID_SHIFT[previewSite] ?? previewSite;
  }
  // After V224: its W013 → W014 lands on 건대, which this move then retires.
  if (!stored.lotteShifted) {
    kioskId = LOTTE_ID_SHIFT[kioskId] ?? kioskId;
    if (previewSite) {
      const moved = LOTTE_ID_SHIFT[previewSite] ?? previewSite;
      previewSite = moved === STARCITY_RETIRED ? undefined : moved;
    }
  }
  // Last: W007 is also a 제주 move SOURCE (old 여객터미널), so it must never be
  // produced before the 제주 move has run.
  if (!stored.testRigShifted) kioskId = TEST_RIG_ID_SHIFT[kioskId] ?? kioskId;
  const changed: Array<'kioskId' | 'previewSite'> = [];
  if (kioskId !== stored.kioskId) changed.push('kioskId');
  if (previewSite !== stored.previewSite) changed.push('previewSite');
  return { kioskId, previewSite, changed };
}
