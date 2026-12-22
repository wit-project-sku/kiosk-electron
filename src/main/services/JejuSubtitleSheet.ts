/**
 * 제주 VideoSubtitle tab → VideoEntry[] — SubtitleService's source for 제주.
 *
 * ── Why a sheet at all ──────────────────────────────────────────────────────
 * Most venues' second-monitor clip map comes from the CMS
 * (`/api/kiosks/{n}/subtitles`). 제주's comes from here: the operators author
 * the rows in the 제주 content spreadsheet first — the CMS was populated FROM
 * this tab — and the copy drifts (production kept stale file names for 뭐먹지 /
 * 지역화폐 / 화장실, which then resolved no clip). So the tab is read at
 * runtime, through the same service-account Sheets access the translations
 * already use, and the API is consulted only when the tab yields nothing.
 *
 * ── What comes out ──────────────────────────────────────────────────────────
 * Rows are emitted exactly as the CMS would carry them: the sheet's own
 * `Key (개발)` value (`Default-1`, `Greeting-2-1`, `To eat Market`, …) and the
 * video file stem. The display's `normalizeClipIndexKeys` already turns those
 * raw keys into the ones the screen map addresses, so a row reads the same
 * whichever source delivered it — nothing downstream knows or cares.
 *
 * Ported from the build-time generator this replaces (scripts/sync-sheet.mjs,
 * retired 2026-09-11), minus the key aliasing that now lives in the display.
 */
import type { KioskLayoutId } from '@shared/types/kiosk';
import type { SubtitleLangText, VideoEntry, VideoSet } from '@shared/types/subtitle';

/**
 * The VideoSubtitle tab each 제주 layout reads. W008 제주공항 and W009
 * 제주국제여객터미널 share JEJU_AIRPORT and one tab — each row is kept only where
 * its video file is on that machine (or where `비디오 폴더명` names that venue).
 * W011 has its own mascot and tab, which carries no file names yet, so it
 * yields nothing until one is filled in.
 */
export const JEJU_SUBTITLE_TABS: Partial<Record<KioskLayoutId, string>> = {
  JEJU_AIRPORT: 'VideoSubtitle_귤이',
  JEJU_HERITAGE: 'VideoSubtitle_Jeju_유산',
};

/**
 * 인사동 (W001–W003) reads its own tab the same way — but as the PRIMARY source,
 * not a fallback: the CMS still carries the pre-refresh file names, which match
 * none of the clips now on the kiosks. See {@link INSA_PARSE}.
 */
export const INSA_SUBTITLE_TAB = 'VideoSubtitle_Insa_v2';
export const INSA_SUBTITLE_LAYOUTS: ReadonlySet<KioskLayoutId> = new Set<KioskLayoutId>(['INSADONG', 'NAM_INSADONG']);

/**
 * 롯데 (W012~W014) — one tab for the three sites (the 로시 clips are the same at each one), read
 * sheet first like 제주's: the operators author the rows there, and the CMS copy of them is on
 * the stage server only (the live server refuses the 롯데 regions, 2026-12-10). See LOTTE_PARSE.
 */
export const LOTTE_SUBTITLE_TAB = 'VideoSubtitle_LOCI';

/** The layouts that read their tab first and ask the API only when it yields nothing. */
export const SHEET_FIRST_SUBTITLE_TABS: Partial<Record<KioskLayoutId, string>> = {
  ...JEJU_SUBTITLE_TABS,
  LOTTE: LOTTE_SUBTITLE_TAB,
};

/** How a venue's tab differs from 제주's. */
export interface SubtitleParseOptions {
  /** Read `파일명 (개발)` only, ignoring `파일명 (운영)`. */
  devNameOnly?: boolean;
  /** Appended to every file stem that does not already end with it (case-insensitive). */
  fileSuffix?: string;
  /** Delete whitespace inside a Key (`To Gallery_Detail` → `ToGallery_Detail`). */
  compactKeys?: boolean;
  /** Keep the first of several rows that name the same key AND file. */
  dedupe?: boolean;
  /** Keep rows the sheet marks as having no clip, as `noVideo` placeholders. */
  keepNoVideoRows?: boolean;
  /** Sheet key → the key the app uses, for typos in the Key column. */
  keyAliases?: Readonly<Record<string, string>>;
  /**
   * The Key column is the file name too (`파일명 (Key)`, not a separate `Key (개발)`): the key is
   * that stem without this prefix (롯데: `LOCI=Default-1` → key `Default-1`).
   */
  keyFromFile?: string;
}

/**
 * 인사동's VideoSubtitle_Insa.
 *
 *  - `파일명 (개발)` is the file's name, used EXACTLY as written (`IS=Weather_Cold=FIN`
 *    ↔ `IS=Weather_Cold=FIN.mp4`) — nothing is added or removed. `파일명 (운영)` is the
 *    retired CMS naming (`INSA=V1_68=Weather=FIN_DOWN`) and is ignored.
 *  - The Key column has a few stray spaces (`To Gallery`) where the app says `ToGallery`.
 *  - `Photo-3` is listed on three rows for one clip.
 */
export const INSA_PARSE: SubtitleParseOptions = {
  devNameOnly: true,
  compactKeys: true,
  dedupe: true,
  keepNoVideoRows: true,
  keyAliases: { Donation_Catgory: 'Donation_Category' },
};

/**
 * 롯데's VideoSubtitle_LOCI: `파일명 (Key)` is the file's name (`LOCI=Weather_Sunny` ↔
 * `LOCI=Weather_Sunny.mp4`) and, without `LOCI=`, the row's key — the playKey the CMS carries
 * for it (`Weather_Sunny`, `Default-1`, …; the display strips the `-N` clip index as on 제주).
 */
export const LOTTE_PARSE: SubtitleParseOptions = { keyFromFile: 'LOCI=' };

/** How a layout's tab is read (제주's needs no options). */
export function subtitleParseFor(layout: KioskLayoutId): SubtitleParseOptions {
  if (INSA_SUBTITLE_LAYOUTS.has(layout)) return INSA_PARSE;
  if (layout === 'LOTTE') return LOTTE_PARSE;
  return {};
}

/** A cell that says the state has no clip rather than naming one. */
const NO_VIDEO = /no\s*video|영상\s*없음/i;

/** Sheet language header → app code. Resolved by name, so a reorder cannot scramble it. */
const SHEET_LANGS: Record<string, keyof SubtitleLangText> = {
  KR: 'ko', EN: 'en', JP: 'ja', CN: 'zh', VN: 'vi', ID: 'id', TH: 'th', RU: 'ru',
};

/** The sets a row may scope itself to via `비디오 폴더명 (운영)`. */
const JEJU_SETS: ReadonlySet<string> = new Set<VideoSet>(['jeju-airport', 'jeju-terminal', 'jeju-heritage']);

/** Trim, and fold the NBSPs spreadsheet cells pick up from pasted text. */
// Built from the code point: a literal NBSP in a regex trips no-irregular-whitespace.
const NBSP = new RegExp(String.fromCharCode(0xa0), 'g');
const clean = (v: unknown): string => String(v ?? '').replace(NBSP, ' ').trim();

interface LangCol {
  code: keyof SubtitleLangText;
  i: number;
}

interface Columns {
  key: number;
  fileDev: number;
  fileOps: number;
  condition: number;
  folder: number;
  reference: number;
  main: LangCol[];
  rightTop: LangCol[];
}

/**
 * Header row → column indices, BY NAME. Throws rather than guessing: every
 * failure here is otherwise silent — a missed 파일명 column yields rows with no
 * video (dropped, monitor stays on the generic reel) and a block slipped by one
 * puts the 우측상단 caption under every clip.
 */
function resolveColumns(header: readonly string[], options: SubtitleParseOptions): Columns {
  const at = (test: (h: string) => boolean): number => header.findIndex((h) => test(clean(h)));
  // 롯데's one 파일명 column is the key as well (see keyFromFile).
  const fileOnly = options.keyFromFile != null ? at((h) => /파일명/.test(h)) : -1;
  const key = options.keyFromFile != null ? fileOnly : at((h) => /^Key\b/i.test(h));
  const fileDev = fileOnly >= 0 ? fileOnly : at((h) => /파일명/.test(h) && /개발/.test(h));
  const fileOps = fileOnly >= 0 ? -1 : at((h) => /파일명/.test(h) && /운영/.test(h));
  const folder = at((h) => /폴더/.test(h));
  const condition = at((h) => /재생조건/.test(h));
  // `참고(reference)` — NOT `VideoFileName (참고용)`, which also contains 참고.
  const reference = at((h) => /^참고|reference/i.test(h));

  // The tab carries two language blocks in sheet order — the subtitle line,
  // then the 우측상단 label. The second block starts where a language repeats,
  // so a tab with fewer than eight languages still splits correctly.
  const main: LangCol[] = [];
  const rightTop: LangCol[] = [];
  header.forEach((raw, i) => {
    const code = SHEET_LANGS[clean(raw).toUpperCase()];
    if (!code) return;
    const block = rightTop.length > 0 || main.some((c) => c.code === code) ? rightTop : main;
    block.push({ code, i });
  });

  const missing: string[] = [];
  if (key < 0) missing.push(options.keyFromFile != null ? '파일명 (Key)' : 'Key (개발)');
  if (fileDev < 0 && fileOps < 0) missing.push('파일명');
  if (!main.some((c) => c.code === 'ko')) missing.push('subtitle KR');
  if (missing.length > 0) {
    throw new Error(
      `could not locate [${missing.join(', ')}] by header name — the tab's header row ` +
        'changed; columns are never guessed by position',
    );
  }
  return { key, fileDev, fileOps, condition, folder, reference, main, rightTop };
}

/** One language block of a row. ko/en/ja/zh are always present (SubtitleLangText
 *  requires them); vi/th/ru/id only when filled. */
function langBlock(row: readonly string[], block: readonly LangCol[]): SubtitleLangText {
  const out: SubtitleLangText = { ko: '', en: '', ja: '', zh: '' };
  for (const { code, i } of block) {
    const v = clean(row[i]);
    if (v || code in out) out[code] = v;
  }
  return out;
}

/**
 * Parse a VideoSubtitle tab. The header is found by content (a `Key` and a
 * `파일명` column) within the first rows, because the tab opens with a banner
 * row above it. `noVideo` counts planned rows whose clip has no file yet — the
 * sheet doubles as the shooting backlog, so those are expected, not errors.
 */
export function parseJejuSubtitleSheet(
  rows: readonly (readonly string[])[],
  options: SubtitleParseOptions = {},
): { entries: VideoEntry[]; noVideo: number } {
  // 롯데's key column is `파일명 (Key)`, not `Key (개발)` — that and the KR subtitle column mark it.
  const keyCell = (c: string): boolean =>
    options.keyFromFile != null ? clean(c).toUpperCase() === 'KR' : /^Key\b/i.test(clean(c));
  const headerAt = rows
    .slice(0, 6)
    .findIndex((r) => r.some(keyCell) && r.some((c) => /파일명/.test(clean(c))));
  if (headerAt < 0) throw new Error('no header row (a "Key" and a "파일명" column) in the first six rows');
  const cols = resolveColumns(rows[headerAt] ?? [], options);

  const entries: VideoEntry[] = [];
  const seen = new Set<string>();
  let noVideo = 0;
  rows.slice(headerAt + 1).forEach((r, i) => {
    let rawKey = clean(r[cols.key]);
    if (options.keyFromFile != null) {
      rawKey = rawKey.slice(rawKey.lastIndexOf('/') + 1).replace(/\.mp4$/i, '');
      if (rawKey.toLowerCase().startsWith(options.keyFromFile.toLowerCase())) {
        rawKey = rawKey.slice(options.keyFromFile.length);
      }
    }
    if (!rawKey || /^Key\b/i.test(rawKey)) return;
    const compact = options.compactKeys ? rawKey.replace(/\s+/g, '') : rawKey;
    const key = options.keyAliases?.[compact] ?? compact;
    // 운영 (the name the file actually ships under) wins over 개발 once filled —
    // except where the venue's files are named after 개발 (see INSA_PARSE).
    const ops = !options.devNameOnly && cols.fileOps >= 0 ? clean(r[cols.fileOps]) : '';
    const named = ops || (cols.fileDev >= 0 ? clean(r[cols.fileDev]) : '');
    const condition = cols.condition >= 0 ? clean(r[cols.condition]) : '';
    if (options.keepNoVideoRows && (NO_VIDEO.test(named) || (!named && NO_VIDEO.test(condition)))) {
      // Listed, but explicitly without a clip: keep its slot (see VideoEntry.noVideo).
      noVideo += 1;
      entries.push({
        key,
        file: '',
        subtitle: langBlock(r, cols.main),
        label: langBlock(r, cols.rightTop),
        buttonId: null,
        sortOrder: i,
        noVideo: true,
      });
      return;
    }
    if (!named) {
      noVideo += 1;
      return;
    }
    let file = named.slice(named.lastIndexOf('/') + 1).replace(/\.mp4$/i, '');
    const suffix = options.fileSuffix;
    if (suffix && !file.toLowerCase().endsWith(suffix.toLowerCase())) file += suffix;
    if (options.dedupe) {
      const id = `${key}\u0000${file}`;
      if (seen.has(id)) return;
      seen.add(id);
    }
    const entry: VideoEntry = {
      key,
      // A folder prefix ("jeju/…") is dropped, as the API path drops it.
      file,
      subtitle: langBlock(r, cols.main),
      label: langBlock(r, cols.rightTop),
      buttonId: null,
      sortOrder: i,
    };
    const folder = cols.folder >= 0 ? clean(r[cols.folder]) : '';
    if (JEJU_SETS.has(folder)) entry.set = folder as VideoSet;
    if (cols.reference >= 0 && /hanbok|한복/i.test(clean(r[cols.reference]))) entry.hanbok = true;
    entries.push(entry);
  });
  return { entries, noVideo };
}
