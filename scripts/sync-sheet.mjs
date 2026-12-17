#!/usr/bin/env node
/**
 * Pulls the kiosk content Google Sheet and generates typed data modules.
 *
 *   npm run sync:sheet
 *
 * Tabs consumed (4-language subset: ko / en / ja / zh):
 *   Localization_Insa  → src/renderer/src/data/localization.generated.ts
 *   PalaceInfo_Insa    → src/renderer/src/data/palaces.generated.ts
 *   AICategory_Insa    → src/renderer/src/data/aiCategories.generated.ts
 *   (W004 오색시장: *_Osaek tabs;  W005 화성휴게소: *_Hwaseong tabs — separate sheets)
 *   NationwideMarkets (전국시장, own sheet) → src/.../nationwideMarkets.generated.ts
 *
 * NOTE: VideoSubtitle_* is NOT generated here — for ANY location. Subtitles are
 * fetched live from the witteria API (SubtitleService → /api/kiosks/{id}/subtitles)
 * and cached in SQLite. (제주 used to have a generated fallback table while its
 * CMS carried no clips; retired 2026-09-11. A 제주 kiosk whose API has no rows
 * now reads its VideoSubtitle tab at RUNTIME instead — SubtitleService →
 * JejuSubtitleSheet — and the renderer's normalizeClipIndexKeys adapts the raw
 * sheet-style playKeys from either source.)
 *
 * Raw CSVs are cached under src/renderer/src/data/sheet-cache/ so the build
 * still works offline; pass --offline to regenerate from the cache only.
 */
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const SHEET_ID = '1AVZoyepjrlWIUtwXamGRYU6TWkKKKgVb7fzwEtbRDaw';
/** W004 오산 오색시장 content sheet (tabs suffixed _Osaek). */
const OSAEK_SHEET_ID = '1_CkWFXfB7ud0sJw-cnIWGvFlTzF12UxDuNylp5HkOiw';
/** W005 화성휴게소 content sheet (tabs suffixed _Hwaseong). */
const HWASEONG_SHEET_ID = '14aWRWrJXPC_J-W4GpZqa_g-3fDjjUsy6BpAhDg8OvVU';
/** W008 제주공항 content sheet (tabs suffixed _Jeju).
 *  Tabs: ShopData_Jeju · AICategory_Jeju · Localization_Jeju_v3 ·
 *  AirportFacilityData_Jeju ·
 *  VideoSubtitle_귤이 · VideoSubtitle_Jeju_유산 · three 규칙 reference tabs.
 *  ShopData is served by the shops API (kioskId=6) and the VideoSubtitle_* tabs
 *  by the subtitles API (see NOTE above); the rest is generated here.
 *  Mirrored in the runtime sync
 *  (src/main/services/sync/GoogleSheetsSyncTransport.ts CONTENT_SHEETS). */
const JEJU_SHEET_ID = '1A90MnKneWksKeL2zEcCUn75JKbnMFj7-OBmQsTkI72I';
/** 전국시장 (nationwide markets) dataset — shared, used by 화성휴게소's 전국휴게소 screen. */
/** W012~W014 롯데 content sheet (one sheet for the three sites; site rows are `Key@W012`).
 *  Tabs read: Localization_Lotte · FacilityData_WorldMall/_Cheongnyangni/_StarCity ·
 *  Text-to-speech_Script (음성 안내). ShopData_* is served by the shops API; VideoSubtitle_LOCI
 *  is read at RUNTIME, like 제주's (SubtitleService, see NOTE above); AICategory_Lotte has no
 *  롯데 screen yet. Keep in step with @shared/constants/lotteSheet.
 *  Must stay a native Google Sheet: the kiosk's launch read (Sheets API) refuses an .xlsx. */
const LOTTE_SHEET_ID = '1ZKoNbnQAtmLaY8Hx5MT1jS8su0FPXKiu9lO7TnsFNOs';
const LOTTE_FACILITY_TABS = {
  W012: 'FacilityData_WorldMall',
  W013: 'FacilityData_Cheongnyangni',
  W014: 'FacilityData_StarCity', // 홍대입구: 건대스타시티점's tab until it has its own (2026-12-07)
};
/** W015 혜화 content sheet (tabs suffixed _Hyehwa). */
const HYEHWA_SHEET_ID = '1Jqq1MvzNCdKvEuWV3D6HyxeDxAjxmFl0wl4d9UN1NRk';
const NATIONWIDE_MARKETS_SHEET_ID = '1EGeS48JvN3YNzFDLiBduKW-t8P5ilSDucNIMUNS2M-4';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = join(ROOT, 'src/renderer/src/data');
const CACHE_DIR = join(DATA_DIR, 'sheet-cache');
const OFFLINE = process.argv.includes('--offline');
/** `--only=hwaseong` regenerates just the W005 tabs and the shared nationwide
 *  sheet (전국시장 / 전국휴게소), leaving every other venue's bundle untouched.
 *  `--only=voice` regenerates just the 제주 voice guidance script.
 *  `--only=jeju-localization` regenerates just the 제주 UI strings.
 *  `--only=lotte` regenerates just the 롯데 tabs (voice script included).
 *  `--only=hyehwa` regenerates just the 혜화 UI strings. */
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice('--only='.length);

/**
 * Localization tabs open with a title row ("운영팀> 2번 모니터> …") ABOVE the
 * Num/Key/Korean header. gviz guesses how many rows are the header and, with that
 * layout, folded the first ~75 data rows into one multi-line header cell (seen
 * 2026-09-30: Localization_Insa came back with 143 of 290 keys, silently losing
 * every MainButton_* / SubHeader_* row). `headers=0` turns the guess off and
 * returns every row as data; the parsers already skip the title row (blank Key)
 * and the header row (Key === 'Key').
 */
const csvUrl = (sheet, sheetId = SHEET_ID) =>
  `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheet)}` +
  (sheet.startsWith('Localization_') || sheet.startsWith('FacilityData_') || sheet === VOICE_TAB_JEJU
    ? '&headers=0'
    : '');

/** RFC-4180 CSV parser (handles quoted fields, escaped quotes, embedded newlines). */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else if (c === '\r') { /* ignore inside quotes too — git autocrlf turns the
        cached CSVs CRLF, which would otherwise embed \r\n in generated strings */ }
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\r') { /* ignore */ }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

/**
 * `expect` guards against gviz's silent fallback: asked for a tab that does not
 * exist (renamed, deleted), gviz answers 200 with the spreadsheet's FIRST tab.
 * That is how a renamed Localization_Hwaseong would have been regenerated from
 * ShopData_Hwaseong. The pattern must match somewhere in the first rows (the
 * header), or the tab is reported missing and nothing is written.
 */
async function loadTab(sheet, sheetId = SHEET_ID, expect = undefined, cacheAs = sheet) {
  const cacheFile = join(CACHE_DIR, `${cacheAs}.csv`);
  if (OFFLINE) {
    if (!existsSync(cacheFile)) {
      const err = new Error(`No cached copy of tab "${sheet}"`);
      err.code = 'TAB_MISSING';
      throw err;
    }
    return parseCSV(await readFile(cacheFile, 'utf8'));
  }
  const res = await fetch(csvUrl(sheet, sheetId));
  if (!res.ok) throw new Error(`Fetch ${sheet} failed: HTTP ${res.status}`);
  const text = await res.text();
  const rows = parseCSV(text);
  // Ten rows: Text-to-speech_Script keeps a five-row colour legend above its header.
  if (expect && !rows.slice(0, 10).some((r) => r.some((c) => expect.test(c)))) {
    const err = new Error(`Tab "${sheet}" not found in sheet ${sheetId} (gviz returned another tab)`);
    err.code = 'TAB_MISSING';
    throw err;
  }
  await writeFile(cacheFile, text, 'utf8');
  return rows;
}

const LOCALIZATION_HEADER = /^\s*Key\s*$/;

const clean = (s) => (s ?? '').replace(/ /g, ' ').trim();
const langText = (ko, en, ja, zh) => ({ ko: clean(ko), en: clean(en), ja: clean(ja), zh: clean(zh) });
/** Strip a leading "12-" group/order prefix from a category label. */
const stripPrefix = (s) => clean(s).replace(/^\s*\d+\s*-\s*/, '');

/**
 * Localization tabs carry four newer languages after Chinese (col 5). Their
 * column order differs per location's sheet, so pass the right map:
 *   Localization_Insa      → vi 6, th 7, ru 8, id 9
 *   Localization_Osaek     → vi 6, id 7, th 8, ru 9
 *   Localization_Hwaseong  → vi 6, id 7, th 8, ru 9
 * Empty cells are dropped so entries stay small and the renderer falls back to
 * Korean (LangText's vi/th/ru/id are optional).
 */
const NEW_LANG_COLS_INSA = { vi: 6, th: 7, ru: 8, id: 9 };
/** 화성 still uses vi, id, th, ru. 오산 used it too until 2026-10-15, when
 *  Localization_Osaek was rebuilt in the INSA order — see headerLangCols. */
const NEW_LANG_COLS_HWASEONG = { vi: 6, id: 7, th: 8, ru: 9 };

/**
 * vi/th/ru/id column indexes from the tab's own header row (the row whose Key
 * cell reads "Key"), falling back to `fallback` when it names none of them.
 * The positions are not stable across sheets or revisions, and a wrong guess is
 * silent: every cell is populated, so Thai simply shows under Indonesian.
 * Mirrors headerLangCols in src/main/services/sync/google/LocalizationSyncParser.ts.
 */
const HEADER_LANGS = [
  ['vi', /^vietnam(ese)?$|^베트남어?$/i],
  ['th', /^thai$|^태국어?$/i],
  ['ru', /^russian$|^러시아어?$/i],
  ['id', /^indonesian?$|^인도네시아어?$/i],
];
const headerColsCache = new WeakMap();
function headerLangCols(rows, fallback) {
  if (headerColsCache.has(rows)) return headerColsCache.get(rows);
  const header = rows.find((r) => clean(r[1]) === 'Key');
  const found = {};
  if (header) {
    for (const [lang, re] of HEADER_LANGS) {
      const i = header.findIndex((c, idx) => idx > 5 && re.test(clean(c)));
      if (i >= 0) found[lang] = i;
    }
  }
  const cols = Object.keys(found).length ? found : fallback;
  headerColsCache.set(rows, cols);
  return cols;
}
/**
 * th/ru/id columns for ONE row: a tab can keep rows typed in an older column
 * order than its header (67 Localization_Hwaseong rows hold Thai under
 * "Indonesian", Russian under "Thai", Indonesian under "Russian"). When the
 * row's Thai and Russian text sit in two of those three columns they are read
 * from there, Indonesian from the third; otherwise the header's columns stand.
 * Mirrors rowLangCols in src/main/services/sync/google/LocalizationSyncParser.ts.
 */
const THAI = /[฀-๿]/;
const CYRILLIC = /[Ѐ-ӿ]/;
function rowLangCols(r, cols) {
  const { th, ru, id } = cols;
  if (th == null || ru == null || id == null) return cols;
  const trio = [th, ru, id];
  const thaiAt = trio.find((i) => THAI.test(r[i] ?? ''));
  const russianAt = trio.find((i) => CYRILLIC.test(r[i] ?? ''));
  if (thaiAt == null || russianAt == null || thaiAt === russianAt) return cols;
  if (thaiAt === th && russianAt === ru) return cols;
  return { ...cols, th: thaiAt, ru: russianAt, id: trio.find((i) => i !== thaiAt && i !== russianAt) };
}

const localizedRow = (r, headerCols) => {
  const out = langText(r[2], r[3], r[4], r[5]);
  const newCols = rowLangCols(r, headerCols);
  for (const [lang, idx] of Object.entries(newCols)) {
    const v = clean(r[idx]);
    if (v) out[lang] = v;
  }
  return out;
};

/**
 * Build an 8-language field. ko/en/ja/zh come from the four `base` columns and
 * are always emitted (even if blank); vi/th/ru/id are read from `newCols` and
 * emitted ONLY when their cell has a value.
 *
 * IMPORTANT — how to add the new languages to these sheets (palaces / AICategory
 * / NationwideMarkets): APPEND the vi/th/ru/id columns at the END of the row,
 * never inserted between existing columns. Appending keeps every existing column
 * index stable, so until you add them these generators produce byte-for-byte the
 * same 4-language output as before (the extra indices just read `undefined`).
 * The per-field trailing layout each generator expects is documented at its call
 * site below.
 */
const langTextExt = (r, base, newCols, xf = clean) => {
  const out = { ko: xf(r[base[0]]), en: xf(r[base[1]]), ja: xf(r[base[2]]), zh: xf(r[base[3]]) };
  for (const lang of ['vi', 'th', 'ru', 'id']) {
    const idx = newCols[lang];
    if (idx != null) {
      const v = xf(r[idx]);
      if (v) out[lang] = v;
    }
  }
  return out;
};

/** Trailing new-language column indices for a field: 4 consecutive cells at
 *  `start`, in vi, th, ru, id order. Used to append new langs after a sheet's
 *  existing 4-language block without disturbing any current column. */
const trail = (start) => ({ vi: start, th: start + 1, ru: start + 2, id: start + 3 });

/**
 * Locate vi/th/ru/id columns in a header row BY NAME. Used for single-field
 * sheets (AICategory) whose extra columns are ragged and inconsistent across
 * kiosks (e.g. AICategory_Osaek already fills cols 5-8 with Korean reference
 * data) — positional appending there is unsafe. A column counts only if its
 * header contains an unambiguous language name, so existing Korean/data columns
 * never match: this is collision-proof and a no-op until such columns exist.
 * To add the new languages, head each new column with its language, e.g.
 * "베트남어" / "Vietnamese", "태국어" / "Thai", "러시아어", "인도네시아어".
 */
const LANG_HEADER_MARKERS = {
  vi: /베트남|vietnam/i,
  th: /태국|thai/i,
  ru: /러시아|russ/i,
  id: /인도네시아|indonesia/i,
};
const findLangCols = (header) => {
  const out = {};
  header.forEach((h, i) => {
    for (const [lang, re] of Object.entries(LANG_HEADER_MARKERS)) {
      if (out[lang] == null && re.test(h || '')) out[lang] = i;
    }
  });
  return out;
};

const BANNER = '// AUTO-GENERATED by scripts/sync-sheet.mjs — do not edit by hand.\n// Run `npm run sync:sheet` to refresh from the Google Sheet.\n';

async function genLocalization() {
  const rows = await loadTab('Localization_Insa', SHEET_ID, LOCALIZATION_HEADER);
  // Columns: 0 Num, 1 Key, 2 Korean, 3 English, 4 Japanese, 5 Chinese, 6 Vietnamese, 7 Thai, 8 Russian, 9 Indonesian.
  const entries = {};
  for (const r of rows.slice(1)) {
    const key = clean(r[1]);
    if (!key || key === 'Key') continue;
    // First row wins, like the runtime sync (LocalizationSyncParser): the tab
    // lists MainButton_Promotion twice and the home button's row is the first.
    if (key in entries) continue;
    entries[key] = localizedRow(r, headerLangCols(rows, NEW_LANG_COLS_INSA));
  }
  const body = Object.entries(entries)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n');
  const out = `${BANNER}import type { LangText } from './types';\n\n/** UI strings keyed by their sheet \`Key\`. */\nexport const LOCALIZATION: Record<string, LangText> = {\n${body}\n};\n`;
  await writeFile(join(DATA_DIR, 'localization.generated.ts'), out, 'utf8');
  return Object.keys(entries).length;
}

/**
 * PalaceInfo_Insa columns are resolved BY HEADER NAME, never by position.
 *
 * This sheet has already been restructured once (30 → 58 columns, with the four
 * new languages INTERLEAVED into every field instead of appended). Positional
 * reads survived that change silently and produced scrambled output — address.ko
 * holding the Vietnamese NAME, phone holding a paragraph of prose — because
 * nothing checks that column 5 is still "주소 (한국어)". Name lookup cannot
 * mis-align, and resolvePalaceCols() below turns any future reshuffle into a
 * loud build failure instead of corrupt content.
 *
 * Headers read "<field> (<language>)" with erratic spacing and the occasional
 * missing paren ("업무시간 (한국어"), so both sides match loosely on the label.
 */
const PALACE_FIELD_MARKERS = {
  name: /업체명/,
  address: /주소/,
  hashtag: /해쉬태그|해시태그/,
  info: /정보/,
  hours: /업무시간/,
  highlights: /볼거리/,
  admission: /입장료/,
};
const PALACE_LANG_MARKERS = {
  ko: /한국어/,
  en: /영어/,
  ja: /일어|일본어/,
  zh: /중국어/,
  vi: /베트남/,
  th: /태국/,
  ru: /러시아/,
  id: /인도네시아/,
};

/**
 * Header row → `{ cols: { name: { ko: 1, en: 2, … }, … }, phone }`.
 * A language with no column is simply absent, so a 4-language sheet still
 * produces 4-language output; ko/en/ja/zh and phone are REQUIRED and throw.
 */
function resolvePalaceCols(header) {
  const cols = {};
  for (const field of Object.keys(PALACE_FIELD_MARKERS)) cols[field] = {};
  let phone = null;

  header.forEach((raw, i) => {
    const h = clean(raw);
    if (!h) return;
    // 전화번호 first: it carries no language suffix and must not fall through.
    if (phone == null && /전화번호/.test(h)) {
      phone = i;
      return;
    }
    const field = Object.keys(PALACE_FIELD_MARKERS).find((f) => PALACE_FIELD_MARKERS[f].test(h));
    if (!field) return;
    const lang = Object.keys(PALACE_LANG_MARKERS).find((l) => PALACE_LANG_MARKERS[l].test(h));
    if (!lang || cols[field][lang] != null) return; // first column for a language wins
    cols[field][lang] = i;
  });

  const missing = [];
  for (const [field, map] of Object.entries(cols)) {
    for (const lang of ['ko', 'en', 'ja', 'zh']) if (map[lang] == null) missing.push(`${field}.${lang}`);
  }
  if (phone == null) missing.push('phone');
  if (missing.length > 0) {
    throw new Error(
      `PalaceInfo_Insa: could not locate [${missing.join(', ')}] by header name. The sheet's ` +
        `header row changed — update PALACE_FIELD_MARKERS / PALACE_LANG_MARKERS in ` +
        `scripts/sync-sheet.mjs. Do NOT fall back to column positions.`,
    );
  }
  return { cols, phone };
}

/** Build an 8-language field from a resolved `{ lang: columnIndex }` map. */
const langTextByCols = (r, map) => {
  const out = { ko: clean(r[map.ko]), en: clean(r[map.en]), ja: clean(r[map.ja]), zh: clean(r[map.zh]) };
  for (const lang of ['vi', 'th', 'ru', 'id']) {
    if (map[lang] == null) continue;
    const v = clean(r[map[lang]]);
    if (v) out[lang] = v;
  }
  return out;
};

async function genPalaces() {
  const rows = await loadTab('PalaceInfo_Insa');
  const { cols, phone } = resolvePalaceCols(rows[0] ?? []);
  const palaces = [];
  for (const r of rows.slice(1)) {
    if (!/^\d+$/.test(clean(r[0]))) continue; // data rows are numbered
    palaces.push({
      name: langTextByCols(r, cols.name),
      address: langTextByCols(r, cols.address),
      hashtag: langTextByCols(r, cols.hashtag),
      info: langTextByCols(r, cols.info),
      hours: langTextByCols(r, cols.hours),
      highlights: langTextByCols(r, cols.highlights),
      admission: langTextByCols(r, cols.admission),
      phone: clean(r[phone]),
    });
  }
  const body = palaces.map((p) => `  ${JSON.stringify(p)},`).join('\n');
  const out = `${BANNER}import type { LangText } from './types';\n\nexport interface PalaceData {\n  name: LangText;\n  address: LangText;\n  hashtag: LangText;\n  info: LangText;\n  hours: LangText;\n  highlights: LangText;\n  admission: LangText;\n  phone: string;\n}\n\n/** 고궁안내 — palace data (one entry per palace). */\nexport const PALACES: PalaceData[] = [\n${body}\n];\n`;
  await writeFile(join(DATA_DIR, 'palaces.generated.ts'), out, 'utf8');
  return palaces.length;
}

async function genAiCategories() {
  const rows = await loadTab('AICategory_Insa');
  // New langs detected by header name (add columns headed 베트남어/태국어/러시아어/
  // 인도네시아어 anywhere); ko/en/ja/zh stay at cols 1-4.
  const langCols = findLangCols(rows[0] ?? []);
  const cats = [];
  for (const r of rows.slice(1)) {
    if (!/^\d+$/.test(clean(r[0]))) continue;
    cats.push(langTextExt(r, [1, 2, 3, 4], langCols, stripPrefix));
  }
  const body = cats.map((c) => `  ${JSON.stringify(c)},`).join('\n');
  const out = `${BANNER}import type { LangText } from './types';\n\n/** '인사' 뭐하지 (AI검색) — 즐길거리 categories, prefix stripped. */\nexport const AI_CATEGORIES: LangText[] = [\n${body}\n];\n`;
  await writeFile(join(DATA_DIR, 'aiCategories.generated.ts'), out, 'utf8');
  return cats.length;
}

// ─── W004 오산 오색시장 (same column layout, _Osaek tabs, separate sheet) ───────
async function genLocalizationOsaek() {
  const rows = await loadTab('Localization_Osaek', OSAEK_SHEET_ID, LOCALIZATION_HEADER);
  // Columns: 0 No, 1 Key, 2 Korean, 3 English, 4 Japanese, 5 Chinese, then vi/th/ru/id
  // in the order the header row names them (INSA order since 2026-10-15).
  const entries = {};
  for (const r of rows.slice(1)) {
    const key = clean(r[1]);
    if (!key || key === 'Key') continue;
    entries[key] = localizedRow(r, headerLangCols(rows, NEW_LANG_COLS_INSA));
  }
  const body = Object.entries(entries)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n');
  const out = `${BANNER}import type { LangText } from './types';\n\n/** W004 오색시장 UI strings keyed by their sheet \`Key\` (Localization_Osaek). */\nexport const LOCALIZATION_OSAEK: Record<string, LangText> = {\n${body}\n};\n`;
  await writeFile(join(DATA_DIR, 'localization-osaek.generated.ts'), out, 'utf8');
  return Object.keys(entries).length;
}

async function genAiCategoriesOsaek() {
  const rows = await loadTab('AICategory_Osaek', OSAEK_SHEET_ID);
  // Header-name detection: this sheet already uses cols 5-8 for Korean reference
  // data, so new-language columns must be found by name, not position.
  const langCols = findLangCols(rows[0] ?? []);
  const cats = [];
  for (const r of rows.slice(1)) {
    if (!/^\d+$/.test(clean(r[0]))) continue;
    const ko = stripPrefix(r[1]);
    if (!ko) continue; // skip numbered-but-blank rows so no nameless tiles render
    cats.push(langTextExt(r, [1, 2, 3, 4], langCols, stripPrefix));
  }
  const body = cats.map((c) => `  ${JSON.stringify(c)},`).join('\n');
  const out = `${BANNER}import type { LangText } from './types';\n\n/** W004 '정이' 모하지(AI검색) 즐길거리 categories, prefix stripped. */\nexport const AI_CATEGORIES_OSAEK: LangText[] = [\n${body}\n];\n`;
  await writeFile(join(DATA_DIR, 'aiCategories-osaek.generated.ts'), out, 'utf8');
  return cats.length;
}

// ─── W015 혜화 (same column layout, separate sheet) ───────
async function genLocalizationHyehwa() {
  const rows = await loadTab('Localization_Hyehwa', HYEHWA_SHEET_ID, LOCALIZATION_HEADER);
  const entries = {};
  for (const r of rows) {
    const key = clean(r[1]);
    if (!key || key === 'Key') continue;
    const cells = localizedRow(r, headerLangCols(rows, NEW_LANG_COLS_INSA));
    if (!Object.values(cells).some(Boolean)) continue; // a key waiting for its copy (NoticeContent)
    entries[key] = cells;
  }
  const body = Object.entries(entries)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n');
  const out = `${BANNER}import type { LangText } from './types';\n\n/** W015 혜화 UI strings keyed by their sheet \`Key\` (Localization_Hyehwa). */\nexport const LOCALIZATION_HYEHWA_SHEET: Record<string, LangText> = {\n${body}\n};\n`;
  await writeFile(join(DATA_DIR, 'localization-hyehwa.generated.ts'), out, 'utf8');
  return Object.keys(entries).length;
}

// ─── W005 화성휴게소 (same column layout, _Hwaseong tabs, separate sheet) ───────
async function genLocalizationHwaseong() {
  // 2026-10-14: the sheet's tab was renamed Localization_Hwaseong_deprecated and
  // no replacement exists yet. Read the live name first; while it is missing,
  // read the deprecated tab (the only copy of the strings) and say so.
  let rows;
  try {
    rows = await loadTab('Localization_Hwaseong', HWASEONG_SHEET_ID, LOCALIZATION_HEADER);
  } catch (e) {
    if (e.code !== 'TAB_MISSING') throw e;
    console.warn('! [hwaseong] Localization_Hwaseong is missing — reading Localization_Hwaseong_deprecated');
    rows = await loadTab('Localization_Hwaseong_deprecated', HWASEONG_SHEET_ID, LOCALIZATION_HEADER);
  }
  // Columns: 0 Num, 1 Key, 2 Korean, 3 English, 4 Japanese, 5 Chinese, 6 Vietnamese, 7 Indonesian, 8 Thai, 9 Russian.
  const entries = {};
  for (const r of rows.slice(1)) {
    const key = clean(r[1]);
    if (!key || key === 'Key') continue;
    entries[key] = localizedRow(r, headerLangCols(rows, NEW_LANG_COLS_HWASEONG));
  }
  const body = Object.entries(entries)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n');
  const out = `${BANNER}import type { LangText } from './types';\n\n/** W005 화성휴게소 UI strings keyed by their sheet \`Key\` (Localization_Hwaseong). */\nexport const LOCALIZATION_HWASEONG: Record<string, LangText> = {\n${body}\n};\n`;
  await writeFile(join(DATA_DIR, 'localization-hwaseong.generated.ts'), out, 'utf8');
  return Object.keys(entries).length;
}

async function genAiCategoriesHwaseong() {
  const rows = await loadTab('AICategory_Hwaseong', HWASEONG_SHEET_ID);
  // Header-name detection: this sheet already uses cols 5-9 for Korean reference
  // data, so new-language columns must be found by name, not position.
  const langCols = findLangCols(rows[0] ?? []);
  const cats = [];
  for (const r of rows.slice(1)) {
    if (!/^\d+$/.test(clean(r[0]))) continue;
    const ko = stripPrefix(r[1]);
    if (!ko) continue; // skip numbered-but-blank rows so no nameless tiles render
    cats.push(langTextExt(r, [1, 2, 3, 4], langCols, stripPrefix));
  }
  const body = cats.map((c) => `  ${JSON.stringify(c)},`).join('\n');
  const out = `${BANNER}import type { LangText } from './types';\n\n/** W005 화성휴게소 모하지(AI검색) 즐길거리 categories, prefix stripped. */\nexport const AI_CATEGORIES_HWASEONG: LangText[] = [\n${body}\n];\n`;
  await writeFile(join(DATA_DIR, 'aiCategories-hwaseong.generated.ts'), out, 'utf8');
  return cats.length;
}

// ─── W008 제주공항 (separate sheet, _Jeju tabs) ────────────────────────
// VERIFIED 2026-08-13 against the real header row, which reads
//   Num · Key · Korean · English · Japanese · Chinese · Vietnamese · Thai ·
//   Russian · Indonesian · 설명,비고 · 구분(위치)
// — i.e. the INSA order (vi 6, th 7, ru 8, id 9), NOT the newer Osaek/Hwaseong
// one this originally assumed. Reading it as Osaek would have put Thai in the
// Indonesian slot, Russian in Thai's and Indonesian in Russian's, silently: every
// cell is non-empty, so nothing would have failed — the kiosk would just have
// shown the wrong language. Re-check this row before trusting any future edit.
//
// Row 0 is a title banner ("운영팀> 2번 모니터> 앱 콘텐츠 내용") and row 1 is the
// header; slice(1) drops the banner and the `key === 'Key'` guard drops the header.

/**
 * This ONE tab serves three venues — the sheet is titled "#W6~8=제주_전체데이터".
 * Seven keys therefore appear TWICE, once for 제주공항/여객선터미널 (mascot 하영)
 * and once for 제주유산문화센터 (mascot 유산): NoticeContent, MainButton_Greeting,
 * MainButton_ToHelp, SubButton_Greeting, Photo_SelectTogether, MainButton_Promotion
 * and SubButton_ToHelp. A plain last-wins loop hands W008 the 유산 rows, so the
 * kiosk renders "안녕 '유산'", "도와줘 '유산'" and "사진촬영 (with '유산')".
 *
 * Ties are broken on the MASCOT NAME, not the `설명, 비고` column, for two reasons:
 *   - the note is WRONG on NoticeContent — the row marked "제주공항, 여객선터미널에
 *     적용" carries YUSAN in all seven translations while the row marked
 *     "제주유산문화센터에 적용" carries HAYOUNG. Both Korean cells say HAYOUNG, the
 *     buttons CMS says 안녕 '하영', and the Figma agrees, so the notes are swapped
 *     on that key;
 *   - the note is ABSENT on SubButton_Greeting, whose two rows differ only by
 *     하영' 소개 / 유산' 소개.
 * The note is also NOT a filter: SubButton_Accommodation carries
 * "제주유산문화센터에 적용" and is the ONLY row for its key — dropping it would lose
 * 숙박안내's subtitle entirely. Hence disambiguation, never exclusion.
 *
 * Scored across all eight language cells: +1 per cell naming this venue's mascot,
 * −1 per cell naming another's. Highest score wins; a tie keeps the LAST row, so
 * every key with no mascot in it (MainButton_Promotion, and all 224 unique keys)
 * behaves exactly as before. Mirrored at runtime in
 * src/main/services/sync/google/LocalizationSyncParser.ts — keep the two in sync.
 *
 * W011 세계자연유산본부 (JEJU_HERITAGE, mascot 유산) is the same tab scored the
 * other way round — genLocalizationJeju emits its picks as a small OVERRIDES
 * module (only the keys whose pick differs) that loc.ts overlays on
 * LOCALIZATION_JEJU, so the ~230-key table isn't bundled twice.
 */
const JEJU_MASCOT_OURS = /하영|HAYOUNG/i;
const JEJU_MASCOT_OTHER = /유산|YUSAN/i;

/** 하영 → 유산 in the scripts where the name is unambiguous. Reversed for 하영. */
const JEJU_MASCOT_RENAME = [
  ['HAYOUNG', 'YUSAN'],
  ['ハヨン', 'ユサン'],
  ['Хаён', 'Юсан'],
];
/** The hangul pair, replaced only when quoted or alone — 유산 is also an
 *  ordinary noun ("세계자연유산"), so a blanket swap corrupts 제주 history copy. */
const JEJU_MASCOT_RENAME_KO = ['하영', '유산'];
const QUOTED = String.raw`['\u2018\u2019"\u201C\u201D()\[\]\u300C\u300D\u300E\u300F]`;

/** Re-case `to` the way `sample` is cased; caseless scripts pass through. */
function matchCase(sample, to) {
  if (sample !== sample.toLowerCase() && sample === sample.toUpperCase()) return to.toUpperCase();
  if (sample.slice(1) === sample.slice(1).toLowerCase()) {
    return to.charAt(0).toUpperCase() + to.slice(1).toLowerCase();
  }
  return to.toLowerCase();
}

/**
 * Rewrite the other venue's mascot name to this venue's inside an already-picked
 * row. `sign` 1 = the 하영 venues (so 유산 → 하영), −1 = 유산 (하영 → 유산).
 *
 * Mirrors renameMascot in LocalizationSyncParser.ts — keep the two in sync.
 * The sheet's 유산 rows still say HAYOUNG in 18 cells (all of MainButton_Greeting's
 * translations, three of MainButton_ToHelp, and every cell of NoticeContent), so
 * picking the right row is not by itself enough. Self-healing: once the sheet is
 * corrected this matches nothing.
 */
function jejuRenameMascot(text, sign) {
  if (!text) return text;
  const other = sign === 1 ? JEJU_MASCOT_OTHER : JEJU_MASCOT_OURS;
  if (!other.test(text)) return text;

  const pairs = sign === 1 ? JEJU_MASCOT_RENAME.map(([a, b]) => [b, a]) : JEJU_MASCOT_RENAME;
  let out = text;
  for (const [from, to] of pairs) out = out.replace(new RegExp(from, 'gi'), (m) => matchCase(m, to));

  const [koFrom, koTo] = sign === 1
    ? [JEJU_MASCOT_RENAME_KO[1], JEJU_MASCOT_RENAME_KO[0]]
    : JEJU_MASCOT_RENAME_KO;
  if (out.trim() === koFrom) return koTo;
  return out.replace(new RegExp('(?<=' + QUOTED + ')' + koFrom + '|' + koFrom + '(?=' + QUOTED + ')', 'g'), koTo);
}

/** Venue score for one row — see the comment above. */
function jejuVenueScore(r) {
  let score = 0;
  for (let i = 2; i <= 9; i++) {
    const cell = r[i] ?? '';
    if (JEJU_MASCOT_OURS.test(cell)) score += 1;
    if (JEJU_MASCOT_OTHER.test(cell)) score -= 1;
  }
  return score;
}

/**
 * Localization_Jeju_v3 has no Num column, so its Key sits in column A and every
 * column after it is one to the left. Restores the shape the row helpers read,
 * and drops the title row above the header — with the shift it would land in the
 * Key column and read as a key.
 * Mirrors withNumColumn in src/main/services/sync/google/LocalizationSyncParser.ts.
 */
function withNumColumn(rows) {
  const header = rows.findIndex((r) => clean(r[0]) === 'Key');
  return header < 0 ? rows : rows.slice(header).map((r) => ['', ...r]);
}

async function genLocalizationJeju() {
  const rows = withNumColumn(await loadTab('Localization_Jeju_v3', JEJU_SHEET_ID, LOCALIZATION_HEADER));
  /** One venue's picks — sign +1 keeps the 하영 rows (W008/W009), −1 keeps 유산's (W011). */
  const pickVenue = (sign) => {
    const entries = {};
    const scores = {};
    for (const r of rows.slice(1)) {
      const key = clean(r[1]);
      if (!key || key === 'Key') continue;
      const score = sign * jejuVenueScore(r);
      // `>=` keeps last-wins on a tie, so single-row keys are untouched.
      if (key in entries && score < scores[key]) continue;
      const cells = localizedRow(r, headerLangCols(rows, NEW_LANG_COLS_INSA));
      for (const lang of Object.keys(cells)) cells[lang] = jejuRenameMascot(cells[lang], sign);
      entries[key] = cells;
      scores[key] = score;
    }
    return entries;
  };
  const entries = pickVenue(1);
  const body = Object.entries(entries)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n');
  const out = `${BANNER}import type { LangText } from './types';

/** W008 제주공항 UI strings keyed by their sheet \`Key\` (Localization_Jeju_v3). */
export const LOCALIZATION_JEJU: Record<string, LangText> = {
${body}
};
`;
  await writeFile(join(DATA_DIR, 'localization-jeju.generated.ts'), out, 'utf8');

  // W011 세계자연유산본부 (JEJU_HERITAGE) — the 유산-preferred picks, emitted as a
  // delta: only the keys whose winning row differs from W008's make the file.
  const heritage = pickVenue(-1);
  const overrides = Object.entries(heritage).filter(
    ([k, v]) => JSON.stringify(entries[k]) !== JSON.stringify(v),
  );
  const heritageBody = overrides.map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n');
  const heritageOut = `${BANNER}import type { LangText } from './types';

/** W011 세계자연유산본부 (JEJU_HERITAGE): the Localization_Jeju_v3 keys whose venue
 *  pick differs from W008's — i.e. the 유산-mascot rows. Overlaid on
 *  LOCALIZATION_JEJU by loc.ts; mirrors the runtime split in
 *  LocalizationSyncParser.VENUE_MASCOTS. */
export const LOCALIZATION_JEJU_HERITAGE_OVERRIDES: Record<string, LangText> = {
${heritageBody}
};
`;
  await writeFile(join(DATA_DIR, 'localization-jeju-heritage.generated.ts'), heritageOut, 'utf8');
  return Object.keys(entries).length;
}

async function genAiCategoriesJeju() {
  const rows = await loadTab('AICategory_Jeju', JEJU_SHEET_ID);
  const langCols = findLangCols(rows[0] ?? []);
  const cats = [];
  for (const r of rows.slice(1)) {
    if (!/^\d+$/.test(clean(r[0]))) continue;
    const ko = stripPrefix(r[1]);
    if (!ko) continue;
    cats.push(langTextExt(r, [1, 2, 3, 4], langCols, stripPrefix));
  }
  const body = cats.map((c) => `  ${JSON.stringify(c)},`).join('\n');
  const out = `${BANNER}import type { LangText } from './types';

/** W008 제주공항 AI검색 categories, prefix stripped. */
export const AI_CATEGORIES_JEJU: LangText[] = [
${body}
];
`;
  await writeFile(join(DATA_DIR, 'aiCategories-jeju.generated.ts'), out, 'utf8');
  return cats.length;
}

/**
 * W008 제주공항 공항시설 (AirportFacilityData_Jeju) — the 도와줘 '하영' map's data.
 *
 * Unlike every other tab here, the eight languages sit in ONE contiguous block
 * per field (ko en jp ch vn th ru id), so `lang8` reads them positionally rather
 * than through `trail`/`findLangCols`. Columns:
 *   0 NO · 1 ShopID ("제주국제공항=국내선=01") · 2-9 ShopName · 10-17 BaseCategory
 *   18-25 Location ("1F 일반" / "2F 면세") · 26 OpeningHours_Kr · 27 PhoneNumber_Kr
 *   28-35 MainProduct
 *
 * `terminal` and `floor` are DERIVED, not columns of their own: the terminal is
 * the middle segment of the ShopID and the floor is the leading token of the
 * Korean Location. Both are what the map keys off (MAPS/PINS in JejuHelp), so
 * deriving them here means the renderer never re-parses a Korean string.
 *
 * Rows whose terminal or floor cannot be read are DROPPED with a warning rather
 * than defaulted — a facility filed onto the wrong floor plan is worse on a
 * wayfinding kiosk than one that is missing.
 */
/**
 * 제주 voice guidance script (음성 안내) — one row per spoken line, keyed
 * `Voice_<line>` (e.g. `Voice_jeju.food.list`, `Voice_global.voice.on`). A key
 * may carry a site suffix (`Voice_jeju.home@W008`); the renderer looks that up
 * before the bare key. Title rows sit above the Key/Korean…Indonesian header, so
 * the language columns are found BY NAME in that header rather than by position.
 * Read by src/layouts/jeju/voice.
 */
const VOICE_TAB_JEJU = 'Text-to-speech_Script';
const VOICE_LANG_HEADERS = {
  ko: /^korean$/i,
  en: /^english$/i,
  ja: /^japanese$/i,
  zh: /^chinese$/i,
  vi: /^vietnamese$/i,
  th: /^thai$/i,
  ru: /^russian$/i,
  id: /^indonesian$/i,
};

/**
 * The header cell's own words. gviz folds the 롯데 tab's legend rows INTO its header row, so a
 * header cell there reads "…두 곳 Key" or "…Korean": the name is the cell's last word.
 */
const lastWord = (c) => clean(c).split(/\s+/).pop() ?? '';

/** `Voice_*` rows of one voice tab → `{ key: LangText }`, keyed without the prefix. */
async function loadVoiceTab(tab, sheetId, cacheAs) {
  const rows = await loadTab(tab, sheetId, /(^|\s)Key\s*$/, cacheAs);
  const header = rows.find((r) => lastWord(r[1]) === 'Key' && r.some((c) => /^korean$/i.test(lastWord(c))));
  if (!header) throw new Error(`${tab}: no Key / Korean header row`);
  const cols = {};
  for (const [lang, re] of Object.entries(VOICE_LANG_HEADERS)) {
    const i = header.findIndex((c) => re.test(lastWord(c)));
    if (i < 0) throw new Error(`${tab}: no "${re.source}" column in the header`);
    cols[lang] = i;
  }
  const entries = {};
  for (const r of rows) {
    const key = clean(r[1]);
    if (!key.startsWith('Voice_')) continue;
    const text = {};
    for (const [lang, i] of Object.entries(cols)) {
      const v = clean(r[i]);
      if (v || ['ko', 'en', 'ja', 'zh'].includes(lang)) text[lang] = v;
    }
    entries[key.slice('Voice_'.length)] = text;
  }
  return entries;
}

/**
 * 롯데 voice guidance script — the 롯데 sheet's own Text-to-speech_Script tab (same columns as
 * 제주's; site rows `@W012`…`@W014`). Cached under another name: the tab name is 제주's too.
 * Read by src/layouts/jeju/voice/lines.ts on the LOTTE layout.
 */
async function genVoiceLotte() {
  const entries = await loadVoiceTab(VOICE_TAB_JEJU, LOTTE_SHEET_ID, 'Lotte_Text-to-speech_Script');
  const body = Object.entries(entries)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n');
  const out = `${BANNER}import type { LangText } from './types';

/** 롯데 voice guidance lines (the 롯데 sheet's ${VOICE_TAB_JEJU}), keyed without the
 *  \`Voice_\` prefix. \`<key>@W012\`-style rows are one site's version of \`<key>\`. */
export const VOICE_LOTTE: Record<string, LangText> = {
${body}
};
`;
  await writeFile(join(DATA_DIR, 'voice-lotte.generated.ts'), out, 'utf8');
  return Object.keys(entries).length;
}

async function genVoiceJeju() {
  const rows = await loadTab(VOICE_TAB_JEJU, JEJU_SHEET_ID, LOCALIZATION_HEADER);
  const header = rows.find((r) => clean(r[1]) === 'Key');
  const cols = {};
  for (const [lang, re] of Object.entries(VOICE_LANG_HEADERS)) {
    const i = header.findIndex((c) => re.test(clean(c)));
    if (i < 0) throw new Error(`${VOICE_TAB_JEJU}: no "${re.source}" column in the header`);
    cols[lang] = i;
  }
  const entries = {};
  for (const r of rows) {
    const key = clean(r[1]);
    if (!key.startsWith('Voice_')) continue;
    const text = {};
    for (const [lang, i] of Object.entries(cols)) {
      const v = clean(r[i]);
      if (v || ['ko', 'en', 'ja', 'zh'].includes(lang)) text[lang] = v;
    }
    entries[key.slice('Voice_'.length)] = text;
  }
  const body = Object.entries(entries)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n');
  const out = `${BANNER}import type { LangText } from './types';

/** 제주 voice guidance lines (${VOICE_TAB_JEJU}), keyed without the \`Voice_\`
 *  prefix. \`<key>@W0xx\` rows are one site's version of \`<key>\`. */
export const VOICE_JEJU: Record<string, LangText> = {
${body}
};
`;
  await writeFile(join(DATA_DIR, 'voice-jeju.generated.ts'), out, 'utf8');
  return Object.keys(entries).length;
}

const JEJU_TERMINALS = { 국내선: 'domestic', 국제선: 'international' };

/** Eight consecutive language cells starting at `start`, in sheet order. */
const lang8 = (r, start) => {
  const out = {
    ko: clean(r[start]),
    en: clean(r[start + 1]),
    ja: clean(r[start + 2]),
    zh: clean(r[start + 3]),
  };
  ['vi', 'th', 'ru', 'id'].forEach((lang, i) => {
    const v = clean(r[start + 4 + i]);
    if (v) out[lang] = v;
  });
  return out;
};

async function genAirportFacilitiesJeju() {
  const rows = await loadTab('AirportFacilityData_Jeju', JEJU_SHEET_ID);
  const facilities = [];
  let dropped = 0;
  let chipOnly = 0;
  for (const r of rows.slice(1)) {
    const name = lang8(r, 2);
    if (!name.ko) continue; // blank row

    const terminal = JEJU_TERMINALS[clean(r[1]).split('=')[1] ?? ''];
    const location = lang8(r, 18);
    const floor = (location.ko.match(/^(\d)F/) ?? [])[1];
    // Terminal is required (ShopID middle segment). Floor comes from Location —
    // when operators add a BaseCategory chip without filing a floor (화장실
    // today: empty Location on 국내선=72 / 국제선=30), KEEP the row with an
    // empty floor so HELP_CHIPS still learns the category and its eight
    // translations. facilitiesOn() never matches '', so these never land on a
    // pin; the plan's own pictograms light them via assignFacilities Pass 3.
    if (!terminal) {
      console.warn(`  ! [jeju] dropped "${name.ko}" — terminal unreadable from "${clean(r[1])}"`);
      dropped += 1;
      continue;
    }
    if (!floor) {
      console.warn(`  ! [jeju] "${name.ko}" has no floor — kept for chip catalog only (${clean(r[1])})`);
      chipOnly += 1;
    }

    facilities.push({
      terminal,
      floor: floor ? `${floor}F` : '',
      name,
      category: lang8(r, 10),
      location,
      openTime: clean(r[26]),
      tel: clean(r[27]),
      mainProduct: lang8(r, 28),
    });
  }

  const body = facilities.map((f) => `  ${JSON.stringify(f)},`).join('\n');
  const out = `${BANNER}import type { LangText } from './types';

/** One row of AirportFacilityData_Jeju. terminal/floor are derived from the
 *  ShopID and Location columns so they line up with the map keys in JejuHelp.
 *  \`floor\` may be '' for chip-catalog-only rows (a BaseCategory with no
 *  Location yet) — those never pair onto a pin. */
export interface AirportFacility {
  terminal: 'domestic' | 'international';
  /** '1F' … '4F', or '' when the sheet row carries no Location. */
  floor: string;
  name: LangText;
  /** BaseCategory — this is what the 도와줘 '하영' chips are built from. */
  category: LangText;
  /** e.g. "1F 일반" / "2F 면세" — the zone within the floor. */
  location: LangText;
  /** Korean only in the sheet. */
  openTime: string;
  /** Korean only in the sheet. */
  tel: string;
  mainProduct: LangText;
}

/** W008 제주공항 facilities, in sheet order (which the map's pin pairing relies on). */
export const AIRPORT_FACILITIES_JEJU: AirportFacility[] = [
${body}
];
`;
  await writeFile(join(DATA_DIR, 'airportFacilities-jeju.generated.ts'), out, 'utf8');
  return { count: facilities.length, dropped, chipOnly };
}

// ─── 전국시장 (nationwide markets) — single sheet, grouped by province ──────────
/** Localization_Lotte → localization-lotte.generated.ts. Same columns as Localization_Jeju_v3. */
async function genLocalizationLotte() {
  const rows = withNumColumn(await loadTab('Localization_Lotte', LOTTE_SHEET_ID, LOCALIZATION_HEADER));
  const entries = {};
  for (const r of rows.slice(1)) {
    const key = clean(r[1]);
    if (!key || key === 'Key') continue;
    // First row wins, as the launch parser (LocalizationSyncParser) does.
    if (key in entries) continue;
    const cells = localizedRow(r, headerLangCols(rows, NEW_LANG_COLS_INSA));
    if (!Object.values(cells).some(Boolean)) continue; // section rows ('홈 화면') and empty site rows
    entries[key] = cells;
  }
  const body = Object.entries(entries)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n');
  const out = `${BANNER}import type { LangText } from './types';

/** 롯데 W012~W014 UI strings keyed by their sheet \`Key\` (Localization_Lotte). A key with an
 *  \`@W012\`-style suffix is that site's own row; layouts/lotte/lotteText prefers it. */
export const LOCALIZATION_LOTTE_SHEET: Record<string, LangText> = {
${body}
};
`;
  await writeFile(join(DATA_DIR, 'localization-lotte.generated.ts'), out, 'utf8');
  return Object.keys(entries).length;
}

/**
 * FacilityData_* → lotteFacilities.generated.ts (롯데 시설안내 · 화장실). Mirrors
 * parseLotteFacilities in src/main/services/sync/google/LotteSheetDataParser.ts — change one,
 * change the other. Columns are found by header name.
 */
async function genFacilitiesLotte() {
  const SUFFIX = [['ko', 'Kr'], ['en', 'En'], ['ja', 'Jp'], ['zh', 'Ch'], ['vi', 'Vn'], ['th', 'Th'], ['ru', 'Ru'], ['id', 'Id']];
  const bySite = {};
  for (const [site, tab] of Object.entries(LOTTE_FACILITY_TABS)) {
    // gviz types ShopID as a number column and drops its text header, so the header row is the
    // one naming ShopName_Kr, and an unnamed first column is ShopID.
    const rows = await loadTab(tab, LOTTE_SHEET_ID, /^ShopName_Kr$/);
    const headerAt = rows.findIndex((r) => r.some((c) => clean(c) === 'ShopName_Kr'));
    if (headerAt < 0) throw new Error(`${tab}: no ShopName_Kr header`);
    const col = new Map();
    rows[headerAt].forEach((c, i) => { const n = clean(c); if (n && !col.has(n)) col.set(n, i); });
    if (!col.has('ShopID')) col.set('ShopID', 0);
    const cell = (r, h) => (col.has(h) ? clean(r[col.get(h)]) : '');
    const text = (r, f) => Object.fromEntries(SUFFIX.map(([lang, sfx]) => [lang, cell(r, `${f}_${sfx}`)]));
    const out = [];
    for (const r of rows.slice(headerAt + 1)) {
      const no = cell(r, 'NO');
      const parts = no.split('=');
      const id = Number(cell(r, 'ShopID'));
      if (parts.length !== 3 || !Number.isFinite(id) || !cell(r, 'ShopName_Kr')) continue;
      out.push({
        id,
        no,
        group: parts[1].trim(),
        name: text(r, 'ShopName'),
        category: text(r, 'BaseCategory'),
        location: text(r, 'Location'),
        hours: cell(r, 'OpeningHours_Kr'),
        tel: cell(r, 'PhoneNumber_Kr'),
        description: text(r, 'Description'),
      });
    }
    bySite[site] = out;
  }
  const body = Object.entries(bySite)
    .map(([site, rows]) => `  ${site}: [\n${rows.map((r) => `    ${JSON.stringify(r)},`).join('\n')}\n  ],`)
    .join('\n');
  const out = `${BANNER}import type { LotteFacility } from '@shared/types/lotteSheet';

/** 롯데 시설안내 · 화장실 rows per site (FacilityData_* tabs of the 롯데 sheet). */
export const LOTTE_FACILITIES: Record<'W012' | 'W013' | 'W014', LotteFacility[]> = {
${body}
};
`;
  await writeFile(join(DATA_DIR, 'lotteFacilities.generated.ts'), out, 'utf8');
  return Object.entries(bySite).map(([s, r]) => `${s} ${r.length}`).join(' · ');
}

async function genNationwideMarkets() {
  // Cols: 0 Num, 1 사진여부, 2-5 name ko/en/jp/cn, 6-9 province, 10-13 district,
  //       14-17 address, 18-21 hashtag, 22-25 description, 26-29 openTime,
  //       30 tel, 31 naverLink.
  // The tab was renamed NationwideMarkets → TraditionalMarket (2026-10); the
  // old name only "worked" because gviz falls back to the first tab.
  const rows = await loadTab('TraditionalMarket', NATIONWIDE_MARKETS_SHEET_ID, /MarketName/);
  const markets = [];
  for (const r of rows.slice(1)) {
    if (!/^\d+$/.test(clean(r[0]))) continue; // data rows are numbered
    // New langs (vi/th/ru/id) APPENDED after naverLink (col 31), one 4-col block
    // per field: name 32-35, province 36-39, district 40-43, address 44-47,
    // hashtag 48-51, description 52-55, openTime 56-59. Each block is vi,th,ru,id.
    const name = langTextExt(r, [2, 3, 4, 5], trail(32));
    if (!name.ko) continue; // skip blank rows
    markets.push({
      name,
      province: langTextExt(r, [6, 7, 8, 9], trail(36)),
      district: langTextExt(r, [10, 11, 12, 13], trail(40)),
      address: langTextExt(r, [14, 15, 16, 17], trail(44)),
      hashtag: langTextExt(r, [18, 19, 20, 21], trail(48)),
      description: langTextExt(r, [22, 23, 24, 25], trail(52)),
      openTime: langTextExt(r, [26, 27, 28, 29], trail(56)),
      tel: clean(r[30]),
      naverLink: clean(r[31]),
    });
  }
  const body = markets.map((m) => `  ${JSON.stringify(m)},`).join('\n');
  const out = `${BANNER}import type { LangText } from './types';\n\nexport interface NationwideMarket {\n  name: LangText;\n  province: LangText;\n  district: LangText;\n  address: LangText;\n  hashtag: LangText;\n  description: LangText;\n  openTime: LangText;\n  tel: string;\n  naverLink: string;\n}\n\n/** 전국시장 — nationwide markets grouped by province (전국휴게소 screen). */\nexport const NATIONWIDE_MARKETS: NationwideMarket[] = [\n${body}\n];\n`;
  await writeFile(join(DATA_DIR, 'nationwideMarkets.generated.ts'), out, 'utf8');
  return markets.length;
}

/**
 * 전국휴게소 — the nationwide sheet's ServiceArea tab (화성휴게소's 전국휴게소 screen).
 * Same columns as TraditionalMarket for name … description (ko/en/jp/cn), then
 * ONE OpenTime column (26), Tel 27, NaverLink 28. No vi/th/ru/id yet; those
 * languages fall back to Korean like any other untranslated cell.
 */
async function genServiceAreas() {
  const rows = await loadTab('ServiceArea', NATIONWIDE_MARKETS_SHEET_ID, /SA Name/);
  const one = (r, i) => ({ ko: clean(r[i]), en: '', ja: '', zh: '' });
  const areas = [];
  for (const r of rows.slice(1)) {
    if (!/^\d+$/.test(clean(r[0]))) continue;
    const name = langText(r[2], r[3], r[4], r[5]);
    if (!name.ko) continue;
    areas.push({
      name,
      province: langText(r[6], r[7], r[8], r[9]),
      district: langText(r[10], r[11], r[12], r[13]),
      address: langText(r[14], r[15], r[16], r[17]),
      hashtag: langText(r[18], r[19], r[20], r[21]),
      description: langText(r[22], r[23], r[24], r[25]),
      openTime: one(r, 26),
      tel: clean(r[27]),
      naverLink: clean(r[28]),
    });
  }
  const body = areas.map((m) => `  ${JSON.stringify(m)},`).join('\n');
  const out = `${BANNER}import type { NationwideMarket } from './nationwideMarkets.generated';\n\n/** 전국휴게소 — nationwide service areas (ServiceArea tab), same shape as 전국시장. */\nexport const SERVICE_AREAS: NationwideMarket[] = [\n${body}\n];\n`;
  await writeFile(join(DATA_DIR, 'serviceAreas.generated.ts'), out, 'utf8');
  return areas.length;
}

async function main() {
  await mkdir(CACHE_DIR, { recursive: true });
  if (ONLY === 'hwaseong') {
    console.log(`✓ [hwaseong] localization: ${await genLocalizationHwaseong()} keys`);
    console.log(`✓ [hwaseong] aiCategories: ${await genAiCategoriesHwaseong()}`);
    console.log(`✓ nationwideMarkets: ${await genNationwideMarkets()}`);
    console.log(`✓ serviceAreas: ${await genServiceAreas()}`);
    return;
  }
  if (ONLY === 'voice') {
    console.log(`✓ [jeju] voice lines: ${await genVoiceJeju()}`);
    return;
  }
  if (ONLY === 'jeju-localization') {
    console.log(`✓ [jeju] localization: ${await genLocalizationJeju()} keys`);
    return;
  }
  if (ONLY === 'lotte') {
    console.log(`✓ [lotte] localization: ${await genLocalizationLotte()} keys`);
    console.log(`✓ [lotte] facilities: ${await genFacilitiesLotte()}`);
    console.log(`✓ [lotte] voice lines: ${await genVoiceLotte()}`);
    return;
  }
  if (ONLY === 'hyehwa') {
    console.log(`✓ [hyehwa] localization: ${await genLocalizationHyehwa()} keys`);
    return;
  }
  if (ONLY) throw new Error(`Unknown --only=${ONLY}`);
  const loc = await genLocalization();
  const palaces = await genPalaces();
  const cats = await genAiCategories();
  console.log(`✓ localization: ${loc} keys`);
  console.log(`✓ palaces:      ${palaces}`);
  console.log(`✓ aiCategories: ${cats}`);

  // W004 오산 오색시장 (separate sheet, _Osaek tabs)
  const locO = await genLocalizationOsaek();
  const catsO = await genAiCategoriesOsaek();
  console.log(`✓ [osaek] localization: ${locO} keys`);
  console.log(`✓ [osaek] aiCategories: ${catsO}`);

  // W005 화성휴게소 (separate sheet, _Hwaseong tabs)
  const locH = await genLocalizationHwaseong();
  const catsH = await genAiCategoriesHwaseong();
  console.log(`✓ [hwaseong] localization: ${locH} keys`);
  console.log(`✓ [hwaseong] aiCategories: ${catsH}`);

  // W008 제주공항 (separate sheet, _Jeju tabs) — skipped until the sheet exists.
  if (JEJU_SHEET_ID) {
    const locJ = await genLocalizationJeju();
    const catsJ = await genAiCategoriesJeju();
    const facJ = await genAirportFacilitiesJeju();
    const voiceJ = await genVoiceJeju();
    console.log(`✓ [jeju] localization: ${locJ} keys`);
    console.log(`✓ [jeju] voice lines: ${voiceJ}`);
    console.log(`✓ [jeju] aiCategories: ${catsJ}`);
    console.log(
      `✓ [jeju] airportFacilities: ${facJ.count}` +
        `${facJ.chipOnly ? ` (${facJ.chipOnly} chip-only)` : ''}` +
        `${facJ.dropped ? ` (${facJ.dropped} dropped)` : ''}`,
    );
  } else {
    console.log('– [jeju] skipped (JEJU_SHEET_ID not set)');
  }

  // W012~W014 롯데 (one sheet for the three sites)
  console.log(`✓ [lotte] localization: ${await genLocalizationLotte()} keys`);
  console.log(`✓ [lotte] facilities: ${await genFacilitiesLotte()}`);
  console.log(`✓ [lotte] voice lines: ${await genVoiceLotte()}`);

  // W015 혜화 (separate sheet)
  console.log(`✓ [hyehwa] localization: ${await genLocalizationHyehwa()} keys`);

  // 전국시장 (nationwide markets, single shared sheet)
  const markets = await genNationwideMarkets();
  console.log(`✓ nationwideMarkets: ${markets}`);
  console.log(`✓ serviceAreas: ${await genServiceAreas()}`);
  console.log(OFFLINE ? '(offline: regenerated from cache)' : '(synced from Google Sheets)');
}

main().catch((e) => {
  console.error('sync-sheet failed:', e.message);
  process.exit(1);
});
