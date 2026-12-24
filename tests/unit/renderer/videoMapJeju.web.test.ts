import { describe, expect, it } from 'vitest';
import {
  clipsForScreen,
  initSubtitles,
  initVideoFiles,
  normalizeClipIndexKeys,
} from '@renderer/lib/videoMap';
import type { VideoEntry, VideoFilesBySet } from '@shared/types/subtitle';

type JejuKiosk = 'W008' | 'W009';
const FOLDER = { W008: 'jeju-airport', W009: 'jeju-terminal' } as const;

const text = (s: string): VideoEntry['subtitle'] => ({ ko: s, en: s, ja: s, zh: s });
const entry = (key: string, file: string, sortOrder: number): VideoEntry => ({
  key,
  file: `GYULI=${file}`,
  subtitle: text(file),
  label: text('제주 앰버서더 "귤이"'),
  buttonId: null,
  sortOrder,
});
/** Rows as the sheet parser emits them: sortOrder is the row's position in the tab. */
const sheet = (rows: [key: string, file: string][]): VideoEntry[] =>
  rows.map(([key, file], i) => entry(key, file, i));

const D = (n: number): [string, string] => [`Default-${n}`, `Default-${n}`];
const X = (n: number): [string, string] => [`Default-Christmas-${n}`, `Christmas-${n}`];
/** VideoSubtitle_귤이's home rows as of 2026-12-23. */
const HOME_ROWS = [
  D(1), D(2), X(1), D(3), D(4), X(2), D(5), D(6), X(1), D(7), D(8), X(2), D(9), D(10),
];

/** What a screen plays on `kiosk`, given its rows; every named file is on disk unless `missing`. */
function plays(
  entries: VideoEntry[],
  screen = 'home',
  kiosk: JejuKiosk = 'W008',
  missing: string[] = [],
): string[] {
  const files = [...new Set(entries.map((e) => e.file))]
    .filter((f) => !missing.includes(f.replace('GYULI=', '')))
    .map((f) => `${f}.mp4`);
  initVideoFiles({ [FOLDER[kiosk]]: files } as unknown as VideoFilesBySet);
  initSubtitles(normalizeClipIndexKeys(entries, kiosk), kiosk);
  return clipsForScreen(screen, 'ko', kiosk).map((c) =>
    decodeURIComponent(c.url.split('/').pop() ?? '').replace(/^GYULI=|\.mp4$/g, ''),
  );
}

describe('제주 home cycle — the sheet row order', () => {
  it.each(['W008', 'W009'] as const)('%s plays the Christmas clips where the sheet has them', (kiosk) => {
    expect(plays(sheet(HOME_ROWS), 'home', kiosk)).toEqual(HOME_ROWS.map(([, file]) => file));
  });

  it('each clip keeps its own row caption', () => {
    plays(sheet(HOME_ROWS));
    expect(clipsForScreen('home', 'ko', 'W008').map((c) => c.subtitle)).toEqual(
      HOME_ROWS.map(([, file]) => file),
    );
  });

  it('follows rows the operators move, add or name for another season', () => {
    const rows: [string, string][] = [D(2), ['Default-NewYear-1', 'NewYear-1'], D(1), X(2), D(3)];
    expect(plays(sheet(rows))).toEqual(['Default-2', 'NewYear-1', 'Default-1', 'Christmas-2', 'Default-3']);
  });

  it('goes back to Default-1~10 once the Christmas rows are deleted', () => {
    const rows = HOME_ROWS.filter(([key]) => !key.includes('Christmas'));
    expect(plays(sheet(rows))).toEqual(Array.from({ length: 10 }, (_, i) => `Default-${i + 1}`));
  });

  it('skips a Christmas clip that is not on the machine and plays the rest', () => {
    expect(plays(sheet(HOME_ROWS), 'home', 'W008', ['Christmas-1', 'Christmas-2'])).toEqual(
      Array.from({ length: 10 }, (_, i) => `Default-${i + 1}`),
    );
  });

  it('the CMS fallback (alphabetical, sortOrder 0) still plays in number order', () => {
    const cms = [1, 10, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => entry(`Default-${n}`, `Default-${n}`, 0));
    expect(plays(cms)).toEqual(Array.from({ length: 10 }, (_, i) => `Default-${i + 1}`));
  });

  it('leaves the other screens on their own clips, ordered by number', () => {
    const rows = sheet([
      ...HOME_ROWS,
      ['TaxFree-2', 'TaxFree-2'],
      ['TaxFree-1', 'TaxFree-1'],
      ['FlightInfo-1', 'FlightInfo-1'],
      ['FlightInf-2', 'FlightInfo-2'],
    ]);
    expect(plays(rows, 'taxfree')).toEqual(['TaxFree-1']);
    expect(plays(rows, 'taxfree_refund')).toEqual(['TaxFree-2']);
    expect(plays(rows, 'flights')).toEqual(['FlightInfo-1', 'FlightInfo-2']);
  });
});

describe('other venues are untouched', () => {
  it('롯데 keeps number order and its own keys', () => {
    const out = normalizeClipIndexKeys(sheet([D(2), X(1), D(1)]), 'W013');
    expect(out.map((e) => [e.key, e.sortOrder])).toEqual([
      ['Default', 1],
      ['Default', 2],
      ['Default-Christmas', 1],
    ]);
  });

  it('인사동 entries pass through as they are', () => {
    const rows = sheet(HOME_ROWS);
    expect(normalizeClipIndexKeys(rows, 'W001')).toBe(rows);
  });
});
