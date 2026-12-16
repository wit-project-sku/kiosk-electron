import type { KioskLayoutId, SupportedLanguage } from '@shared/types/kiosk';
import { createLogger } from '@main/core/logger';

const log = createLogger('localization-sync-parser');

/**
 * Column index of each language in the Localization tab. The first six columns
 * are shared (0 Num, 1 Key, 2 Korean, 3 English, 4 Japanese, 5 Chinese) but the
 * four newer languages sit in a DIFFERENT order per location's sheet, so the
 * column set is keyed by layout. The tab's own header row is read first
 * (headerLangCols); this table is the fallback when it names no language:
 *   Localization_Insa      → 6 Vietnamese, 7 Thai,       8 Russian, 9 Indonesian
 *   Localization_Osaek     → 6 Vietnamese, 7 Thai,       8 Russian, 9 Indonesian
 *                            (rebuilt in the INSA order 2026-10-15; it used to be
 *                            vi, id, th, ru like 화성)
 *   Localization_Hwaseong  → 6 Vietnamese, 7 Indonesian, 8 Thai,    9 Russian
 *   Localization_Jeju_v3   → 6 Vietnamese, 7 Thai,       8 Russian, 9 Indonesian
 *                            once withNumColumn has restored its missing Num column
 *                            (VERIFIED 2026-08-13 against the sheet's header row:
 *                            제주 follows the INSA order, not the newer template
 *                            this once assumed. Getting it wrong is silent — the
 *                            cells are all populated, so the kiosk simply shows
 *                            Thai text under Indonesian and so on.)
 */
const SHARED_COLS: Array<{ lang: SupportedLanguage; index: number }> = [
  { lang: 'ko', index: 2 },
  { lang: 'en', index: 3 },
  { lang: 'ja', index: 4 },
  { lang: 'zh', index: 5 },
];

const INSA_NEW: Array<{ lang: SupportedLanguage; index: number }> = [
  { lang: 'vi', index: 6 },
  { lang: 'th', index: 7 },
  { lang: 'ru', index: 8 },
  { lang: 'id', index: 9 },
];

const HWASEONG_NEW: Array<{ lang: SupportedLanguage; index: number }> = [
  { lang: 'vi', index: 6 },
  { lang: 'id', index: 7 },
  { lang: 'th', index: 8 },
  { lang: 'ru', index: 9 },
];

const NEW_LANG_COLS: Record<KioskLayoutId, Array<{ lang: SupportedLanguage; index: number }>> = {
  INSADONG: INSA_NEW,
  NAM_INSADONG: INSA_NEW,
  OSAN: INSA_NEW,
  HWASEONG: HWASEONG_NEW,
  JEJU_AIRPORT: INSA_NEW,
  JEJU_HERITAGE: INSA_NEW, // same Localization_Jeju_v3 tab, same column order
  // KADA W202 has no Localization tab at all (see CONTENT_SHEETS), so there are
  // no extra language columns to map. The parser never runs for this layout —
  // the transport skips it on the empty sheetId — and an empty list keeps that
  // true by construction rather than by borrowing another venue's column order.
  KADA: [],
  // 롯데 has no Localization tab yet (see CONTENT_SHEETS) — same reasoning as KADA.
  LOTTE: [],
  // 혜화 has no Localization tab yet (see CONTENT_SHEETS).
  HYEHWA: [],
};

/**
 * Layouts whose Localization tab is SHARED with another venue, and the mascot
 * names that tell the rows apart.
 *
 * Localization_Jeju_v3 serves 제주국제공항 W008 / 제주국제여객터미널 W009 (both mascot
 * 하영) and 세계자연유산본부 W011 (mascot 유산) from one tab — the sheet is titled
 * "#W6~8=제주_전체데이터" — so seven keys appear twice. Without this, last-wins gives
 * a 하영 machine the 유산 rows and the kiosk shows "안녕 '유산'", "도와줘 '유산'",
 * "사진촬영 (with '유산')".
 *
 * The scoring is keyed by LAYOUT, so W008 and W009 are covered by the one
 * JEJU_AIRPORT entry — they are the same venue as far as this sheet is concerned.
 * JEJU_HERITAGE (W011) is the same tab with the mascots the other way round —
 * that asymmetry is the whole reason W011 has its own layout id.
 *
 * The `설명, 비고` column looks like the obvious discriminator and is not usable:
 * it is SWAPPED on NoticeContent (the row marked 제주공항 carries YUSAN in all
 * seven translations) and ABSENT on SubButton_Greeting. It is also not a filter —
 * SubButton_Accommodation is marked 제주유산문화센터 and is the only row for its
 * key, so excluding by note would lose 숙박안내's subtitle. Mascot scoring is
 * both present and correct on every ambiguous key.
 *
 * Mirrored at build time in scripts/sync-sheet.mjs (jejuVenueScore) — keep both
 * in sync, or a fresh build and a synced kiosk disagree about the mascot.
 */
interface VenueMascots {
  ours: RegExp;
  other: RegExp;
  /**
   * Other-mascot HANGUL spelling → ours. Replaced only next to a quote or as a
   * whole cell — 유산 is also an ordinary noun ("세계자연유산", "인류무형문화유산"),
   * and a blanket swap turns those into "자연하영" / "인류무형문화하영".
   */
  renameKo: readonly [from: string, to: string];
  /**
   * The same name in the scripts where it is unambiguous — no Korean word
   * contains HAYOUNG / YUSAN / ハヨン / ユサン / Хаён / Юсан — so these are
   * replaced wherever they appear, preserving the sample's capitalisation.
   */
  rename: ReadonlyArray<readonly [from: string, to: string]>;
}

/** Quote and bracket characters the sheet wraps the mascot's name in. */
const QUOTED = String.raw`['\u2018\u2019"\u201C\u201D()\[\]\u300C\u300D\u300E\u300F]`;

const VENUE_MASCOTS: Partial<Record<KioskLayoutId, VenueMascots>> = {
  JEJU_AIRPORT: {
    ours: /하영|HAYOUNG/i,
    other: /유산|YUSAN/i,
    renameKo: ['유산', '하영'],
    rename: [
      ['YUSAN', 'HAYOUNG'],
      ['ユサン', 'ハヨン'],
      ['Юсан', 'Хаён'],
    ],
  },
  JEJU_HERITAGE: {
    ours: /유산|YUSAN/i,
    other: /하영|HAYOUNG/i,
    renameKo: ['하영', '유산'],
    rename: [
      ['HAYOUNG', 'YUSAN'],
      ['ハヨン', 'ユサン'],
      ['Хаён', 'Юсан'],
    ],
  },
};

/** Re-case `replacement` the way `sample` is cased (ALL CAPS / Title / lower).
 *  Korean and katakana are caseless, so every branch returns them unchanged. */
function matchCase(sample: string, replacement: string): string {
  if (sample !== sample.toLowerCase() && sample === sample.toUpperCase()) return replacement.toUpperCase();
  if (sample.slice(1) === sample.slice(1).toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1).toLowerCase();
  }
  return replacement.toLowerCase();
}

/**
 * Rewrite the OTHER venue's mascot name to this venue's, inside a row the
 * tie-break has already assigned to us.
 *
 * Picking the right ROW is not enough, because the sheet's rows are copy-pasted
 * and then only partly re-worded. Measured on 2026-08-24, the 유산-marked rows
 * still say HAYOUNG in 18 cells: every non-Korean cell of MainButton_Greeting
 * ("Hello 'HAYOUNG'"), three of MainButton_ToHelp, and ALL EIGHT of
 * NoticeContent — whose Korean names HAYOUNG on both rows, so 제주공항 shows it
 * too. Without this a W011 kiosk headed 안녕 '유산' greets its visitors in
 * English as "Hello 'HAYOUNG'".
 *
 * Scoped by construction rather than by a key list: on a 유산 kiosk the string
 * 하영 should never appear at all, and vice versa. It is also self-healing —
 * once the operators correct the sheet there is nothing left to match, so this
 * becomes a no-op rather than something to remember to remove.
 */
function renameMascot(text: string, mascots: VenueMascots): string {
  if (!text || !mascots.other.test(text)) return text;

  let out = text;
  for (const [from, to] of mascots.rename) {
    out = out.replace(new RegExp(from, 'gi'), (m) => matchCase(m, to));
  }

  // Hangul: the whole cell (Greeting_NameContent is a bare "하영"), or an
  // occurrence touching a quote — "안녕 '하영'", "하영' 소개", "마스코트 '하영'를".
  // Anything else is an ordinary word that happens to contain 유산.
  const [koFrom, koTo] = mascots.renameKo;
  if (out.trim() === koFrom) return koTo;
  return out.replace(new RegExp('(?<=' + QUOTED + ')' + koFrom + '|' + koFrom + '(?=' + QUOTED + ')', 'g'), koTo);
}

/**
 * Collapse rows that share a key down to this venue's row.
 *
 * Scored across the eight language cells: +1 per cell naming our mascot, −1 per
 * cell naming another venue's. Highest score wins and a tie keeps the LAST row,
 * so a key with one row — or with no mascot anywhere in it, like
 * MainButton_Promotion — comes through exactly as it would have.
 */
function pickVenueRows(rows: string[][], mascots: { ours: RegExp; other: RegExp }): string[][] {
  const best = new Map<string, { row: string[]; score: number }>();
  const order: string[] = [];

  for (const row of rows) {
    const key = (row[1] ?? '').trim();
    if (!key || key === 'Key') continue;

    let score = 0;
    for (let i = 2; i <= 9; i++) {
      const cell = row[i] ?? '';
      if (mascots.ours.test(cell)) score += 1;
      if (mascots.other.test(cell)) score -= 1;
    }

    const prev = best.get(key);
    if (!prev) order.push(key);
    if (prev && score < prev.score) continue;
    best.set(key, { row, score });
  }

  return order.map((key) => best.get(key)!.row);
}

export type LocalizationByLang = Partial<Record<SupportedLanguage, Record<string, string>>>;

/** Header text → language, for the four columns whose order varies by sheet. */
const HEADER_LANGS: Array<{ lang: SupportedLanguage; pattern: RegExp }> = [
  { lang: 'vi', pattern: /^vietnam(ese)?$|^베트남어?$/i },
  { lang: 'th', pattern: /^thai$|^태국어?$/i },
  { lang: 'ru', pattern: /^russian$|^러시아어?$/i },
  { lang: 'id', pattern: /^indonesian?$|^인도네시아어?$/i },
];

/**
 * vi/th/ru/id column indexes read from the tab's own header row (the row whose
 * Key cell reads "Key"), or null when there is no such row or it names none of
 * them — then the per-layout NEW_LANG_COLS table applies.
 *
 * The header wins because the order is not stable: on 2026-10-15
 * Localization_Osaek was rebuilt in the INSA order (vi, th, ru, id) while
 * NEW_LANG_COLS still said vi, id, th, ru — every cell populated, so the kiosk
 * would have shown Thai to Indonesian visitors, Russian to Thai and Indonesian
 * to Russian, with nothing reporting it. Mirrored in scripts/sync-sheet.mjs.
 */
function headerLangCols(rows: string[][]): Array<{ lang: SupportedLanguage; index: number }> | null {
  const header = rows.find((row) => (row[1] ?? '').trim() === 'Key');
  if (!header) return null;
  const found: Array<{ lang: SupportedLanguage; index: number }> = [];
  for (const { lang, pattern } of HEADER_LANGS) {
    const index = header.findIndex((cell, i) => i > 5 && pattern.test((cell ?? '').trim()));
    if (index >= 0) found.push({ lang, index });
  }
  if (found.length === 0) return null;
  log.info('Localization language columns read from the header row', {
    columns: Object.fromEntries(found.map(({ lang, index }) => [lang, index])),
  });
  return found;
}

const THAI = /[฀-๿]/;
const CYRILLIC = /[Ѐ-ӿ]/;

/**
 * The th/ru/id columns for ONE row. The header names them, but a tab can hold
 * rows typed in an older column order: Localization_Hwaseong's header reads
 * vi, id, th, ru while 67 of its rows (Photo_*, Taxfree_*, Search_*, …) still
 * carry Thai under "Indonesian", Russian under "Thai" and Indonesian under
 * "Russian". Thai and Russian are told apart by script, so when the row's Thai
 * text and Russian text sit in two of those three columns, they are read from
 * there and Indonesian from the third. Anything less certain keeps the header's
 * columns. Mirrored in scripts/sync-sheet.mjs (rowLangCols).
 */
function rowLangCols(
  row: string[],
  cols: Array<{ lang: SupportedLanguage; index: number }>,
): Array<{ lang: SupportedLanguage; index: number }> {
  const at = (lang: SupportedLanguage): number | undefined => cols.find((c) => c.lang === lang)?.index;
  const th = at('th');
  const ru = at('ru');
  const id = at('id');
  if (th == null || ru == null || id == null) return cols;
  const trio = [th, ru, id];
  const thaiAt = trio.find((i) => THAI.test(row[i] ?? ''));
  const russianAt = trio.find((i) => CYRILLIC.test(row[i] ?? ''));
  if (thaiAt == null || russianAt == null || thaiAt === russianAt) return cols;
  if (thaiAt === th && russianAt === ru) return cols;
  const idAt = trio.find((i) => i !== thaiAt && i !== russianAt)!;
  const moved: Partial<Record<SupportedLanguage, number>> = { th: thaiAt, ru: russianAt, id: idAt };
  return cols.map((c) => (moved[c.lang] != null ? { lang: c.lang, index: moved[c.lang]! } : c));
}

/**
 * Localization_Jeju_v3 has no Num column, so its Key sits in column A rather
 * than B and every column after it is one to the left. Restores the shape the
 * rest of this file reads, and drops the title row above the header — with the
 * shift it would land in the Key column and read as a key.
 * Mirrored in scripts/sync-sheet.mjs.
 */
function withNumColumn(rows: string[][]): string[][] {
  const header = rows.findIndex((row) => (row[0] ?? '').trim() === 'Key');
  return header < 0 ? rows : rows.slice(header).map((row) => ['', ...row]);
}

/**
 * Parses a Localization tab into per-language `{ key: text }` maps. Header /
 * blank-key rows are skipped; empty cells are omitted (the renderer falls back
 * to Korean, then the key). Column layout for the four newer languages depends
 * on the kiosk layout — see NEW_LANG_COLS.
 */
export function parseLocalizationSheet(sheetRows: string[][], layout: KioskLayoutId): LocalizationByLang {
  const rows = withNumColumn(sheetRows);
  const cols = [...SHARED_COLS, ...(headerLangCols(rows) ?? NEW_LANG_COLS[layout])];
  const result: LocalizationByLang = {};
  for (const { lang } of cols) result[lang] = {};

  // Shared-tab layouts collapse to one row per key FIRST — see pickVenueRows.
  // Doing it here rather than inside the loop matters: the merge below skips
  // empty cells, so a 유산 row with a blank ja/zh would otherwise leave 하영's
  // translations in place and mix the two venues within a single key.
  const mascots = VENUE_MASCOTS[layout];
  const source = mascots ? pickVenueRows(rows, mascots) : rows;

  // A key listed twice keeps its FIRST row. Localization_Insa has
  // MainButton_Promotion in the home-button block ("PROMOTION(준비중)", the K-DRAMA
  // button's label) and again further down beside the promotion page's rows;
  // last-wins put the second row's drama title on the home button.
  const seen = new Set<string>();
  for (const row of source) {
    const key = (row[1] ?? '').trim();
    if (!key || key === 'Key') continue; // skip section/header rows
    if (seen.has(key)) continue;
    seen.add(key);

    for (const { lang, index } of rowLangCols(row, cols)) {
      const raw = (row[index] ?? '').replace(/ /g, ' ').trim();
      // Correct any residual other-venue mascot name — see renameMascot.
      const text = mascots ? renameMascot(raw, mascots) : raw;
      if (text) result[lang]![key] = text;
    }
  }

  log.info('Parsed localization sheet', {
    layout,
    keys: Object.keys(result.ko ?? {}).length,
  });
  return result;
}

/**
 * Only the rows whose key starts with `prefix`, per language — what a venue borrows from another
 * venue's Localization tab (GoogleSheetsSyncTransport's `borrowedRows`).
 */
export function rowsWithPrefix(byLang: LocalizationByLang, prefix: string): LocalizationByLang {
  const out: LocalizationByLang = {};
  for (const [lang, entries] of Object.entries(byLang) as Array<[keyof LocalizationByLang, Record<string, string> | undefined]>) {
    out[lang] = Object.fromEntries(Object.entries(entries ?? {}).filter(([k]) => k.startsWith(prefix)));
  }
  return out;
}
