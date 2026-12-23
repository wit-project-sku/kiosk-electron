import type { Lang } from '@renderer/lib/i18n';
import { changeLanguagePlayKey } from '@shared/config/languages';
import { getKioskLocation, isJejuLayout } from '@shared/config/kioskLocations';
import type { KioskId, KioskLayoutId } from '@shared/types/kiosk';
import { pickText } from '@renderer/data/types';
import { LEGACY_VIDEO_SETS, VIDEO_SETS, type VideoEntry, type VideoFilesBySet, type VideoSet } from '@shared/types/subtitle';

/**
 * Resolves the AI-model display videos for each kiosk screen, from that
 * location's VideoSubtitle tab (Insa / Osaek / Hwaseong / 제주's VideoSubtitle_귤이).
 * The customer display plays the clip(s) for the current screen (looping
 * forever); `Default` is the idle/attract sequence.
 *
 * Everything per-location is keyed off three tables — {@link VIDEO_SET_BY_LAYOUT}
 * (+ its {@link VIDEO_SET_BY_KIOSK} exceptions) and {@link SCREEN_KEYS_BY_LAYOUT} —
 * so adding a location is a couple of entries, not a new branch in every lookup.
 */

export interface DisplayClip {
  url: string;
  subtitle: string;
  label: string;
  /** The model wears the PARK SUL NYEO hanbok — the wall shows the 박술녀 logo. */
  hanbok: boolean;
}

const toClip = (e: VideoEntry, url: string, lang: Lang): DisplayClip => ({
  url,
  subtitle: pickText(e.subtitle, lang),
  label: pickText(e.label, lang),
  hanbok: e.hanbok === true,
});

/** Normalize a file stem so API names tolerant-match the real files. */
const norm = (s: string): string => s.toLowerCase().replace(/\.mp4$/, '').replace(/[^a-z0-9]/g, '');

// The real .mp4 files on disk, per set — the SINGLE source of truth for which
// videos exist. Populated by initVideoFiles() from the main process's live
// directory listing (IPC VideosList); empty until then. No build-time manifest,
// so adding a video file makes it resolvable without a rebuild.
const emptyBySet = <T,>(make: () => T): Record<VideoSet, T> =>
  Object.fromEntries(VIDEO_SETS.map((s) => [s, make()])) as Record<VideoSet, T>;

/**
 * One real file, and the folder it actually lives in.
 *
 * The two can differ: a 제주 set inherits the pre-split shared `jeju` folder, so
 * a clip belonging to `jeju-airport` may still be sitting under `jeju/`. The
 * `media://` URL has to name the folder the bytes are in, not the set that
 * claims them, or it 404s.
 */
interface VideoFile {
  folder: string;
  name: string;
}

const FILES_BY_SET: Record<VideoSet, VideoFile[]> = emptyBySet<VideoFile[]>(() => []);
const FILE_BY_NORM: Record<VideoSet, Map<string, VideoFile>> = emptyBySet(() => new Map());

/** The sets that inherit the pre-split shared 제주 folder (see LEGACY_VIDEO_SETS). */
const JEJU_SETS: readonly VideoSet[] = ['jeju-airport', 'jeju-terminal', 'jeju-heritage'];

const mediaUrl = (f: VideoFile): string => `media://video/${f.folder}/${encodeURIComponent(f.name)}`;

/**
 * Load the real on-disk video file names (from IPC VideosList) so subtitle
 * entries and the attract wall resolve against files that actually exist right
 * now. Idempotent; call again to refresh after a sync.
 *
 * A 제주 set is its OWN folder plus whatever is still sitting in the pre-split
 * shared `jeju` folder. Own files win on a name clash, so populating
 * `jeju-airport` progressively shadows the shared copies one clip at a time
 * rather than requiring the whole folder to be moved in one go.
 */
export function initVideoFiles(bySet: VideoFilesBySet): void {
  const legacy = LEGACY_VIDEO_SETS.flatMap((folder) =>
    (bySet[folder] ?? []).map((name) => ({ folder, name })),
  );
  for (const set of VIDEO_SETS) {
    const own: VideoFile[] = (bySet[set] ?? []).map((name) => ({ folder: set, name }));
    const inherited = JEJU_SETS.includes(set)
      ? legacy.filter((f) => !own.some((o) => norm(o.name) === norm(f.name)))
      : [];
    FILES_BY_SET[set] = [...own, ...inherited];
    FILE_BY_NORM[set] = new Map(FILES_BY_SET[set].map((f) => [norm(f.name), f]));
  }
}

/**
 * How many distinct clips `kioskId`'s video set has in a VideosList result —
 * counted the way initVideoFiles resolves them (a 제주 set includes the
 * pre-split shared folder). The 지점 설정 screen warns when a site has none.
 */
export function siteVideoCount(bySet: VideoFilesBySet, kioskId: KioskId): number {
  const set = videoSetFor(kioskId);
  const folders: (keyof VideoFilesBySet)[] = JEJU_SETS.includes(set) ? [set, ...LEGACY_VIDEO_SETS] : [set];
  return new Set(folders.flatMap((folder) => (bySet[folder] ?? []).map(norm))).size;
}

/** Every playable video URL in a set, in listing order (generic attract wall). */
export function videoUrlsForSet(set: VideoSet): string[] {
  return FILES_BY_SET[set].map(mediaUrl);
}

/**
 * The file a sheet stem names, within one set — by exact name (`norm` only makes
 * the comparison case- and punctuation-insensitive). The sheet's `파일명` is the
 * file's name; nothing is added to or taken off it.
 */
function findFile(stem: string, set: VideoSet): VideoFile | undefined {
  return FILE_BY_NORM[set].get(norm(stem));
}

/** Resolve a sheet file stem to a media:// URL within the kiosk's video set. */
function resolveUrl(stem: string, set: VideoSet): string | null {
  const file = findFile(stem, set);
  return file ? mediaUrl(file) : null;
}

function buildByKey(entries: VideoEntry[]): Map<string, VideoEntry[]> {
  const m = new Map<string, VideoEntry[]>();
  for (const e of entries) {
    const list = m.get(e.key) ?? [];
    list.push(e);
    m.set(e.key, list);
  }
  return m;
}

/** Group entries by their owning `buttons.id` (skips autoSubtitles, which have
 *  no buttonId). Built from the same file-filtered list as buildByKey. */
function buildByButton(entries: VideoEntry[]): Map<number, VideoEntry[]> {
  const m = new Map<number, VideoEntry[]>();
  for (const e of entries) {
    if (e.buttonId == null) continue;
    const list = m.get(e.buttonId) ?? [];
    list.push(e);
    m.set(e.buttonId, list);
  }
  return m;
}

// Mutable maps, one per video set — populated by initSubtitles() once main's
// SubtitleService answers. Its source is the CMS API (SQLite-cached), except
// where the venue's VideoSubtitle Google Sheet tab is read at runtime instead:
// 인사동 always, and 제주 first (the API only when the sheet yields nothing —
// see SubtitleService). There is no bundled table, so a never-synced kiosk with no
// network shows no clips (the generic attract wall) until it reaches one once.
let BY_KEY: Record<VideoSet, Map<string, VideoEntry[]>> = emptyBySet(() => new Map());

// Same entries indexed by owning `buttons.id` — lets a top-level home tile resolve
// its clip straight from its DB id (API-driven) instead of a hardcoded
// screen→playKey guess. Only entries from `data.buttons[]` have a buttonId;
// autoSubtitles (Default idle, weather) have none and live only in BY_KEY.
let BY_BUTTON: Record<VideoSet, Map<number, VideoEntry[]>> = emptyBySet(() => new Map());

/** Each layout's video set. Locations sharing a design share a set (W001–W003). */
const VIDEO_SET_BY_LAYOUT: Record<KioskLayoutId, VideoSet> = {
  INSADONG: 'insadong',
  NAM_INSADONG: 'insadong',
  OSAN: 'osaek',
  HWASEONG: 'hwaseong',
  JEJU_AIRPORT: 'jeju-airport',
  JEJU_HERITAGE: 'jeju-heritage',
  // KADA W202 gets its OWN set rather than borrowing insadong's, even though
  // resources/videos/kada/ does not exist yet. Pointing it at 'insadong' would
  // put 인사동 AI-model clips and Korean subtitles on Monitor 2 in Hanoi; an
  // empty set resolves no clips, so the customer display stays on its attract
  // slideshow until KADA footage is dropped into that folder.
  KADA: 'kada',
  // 롯데 (W012–W014) — one set for every branch: the 로시 (LOCI) clips are the
  // same at each one (VideoSubtitle_LOCI, files `LOCI=<Key>.mp4`).
  LOTTE: 'lotte',
  // 혜화 (W015) — its own set, empty until its footage exists (as KADA's).
  HYEHWA: 'hyehwa',
};

/**
 * Per-KIOSK overrides, consulted before the layout table.
 *
 * Layout is the right granularity everywhere except 제주: W008 제주공항 and W009
 * 제주국제여객터미널 deliberately share the JEJU_AIRPORT layout (one design, one
 * sheet, one mascot) but must NOT share footage — the airport reels are about
 * 항공편/탑승구 and the terminal's about 여객선/뱃길. So the venue that diverges
 * from its layout's default is named here rather than being given a layout id
 * it does not need.
 */
const VIDEO_SET_BY_KIOSK: Partial<Record<KioskId, VideoSet>> = {
  W009: 'jeju-terminal',
};

/** Which video set a kiosk's own subtitle entries belong to — the caller
 *  already knows this (it fetched `/api/kiosks/{thisKiosk}/subtitles`), so
 *  entries are assigned directly instead of guessed from the file name. */
export function videoSetFor(kioskId?: KioskId): VideoSet {
  if (kioskId == null) return 'insadong';
  return VIDEO_SET_BY_KIOSK[kioskId] ?? VIDEO_SET_BY_LAYOUT[getKioskLocation(kioskId).layout];
}

/**
 * Load API-sourced subtitle entries into the active map for `kioskId`'s own
 * video set. Called once after the renderer fetches SubtitlesGet — the
 * response is always THIS kiosk's own data, so every entry is assigned to
 * `kioskId`'s set directly (not guessed by matching the file name against all
 * three manifests: several video files are bundled identically across sets,
 * e.g. every Osaek file also exists in the Insadong manifest, which used to
 * make Osaek's entries misclassify as Insadong's and never actually apply).
 * Only entries whose video file stem resolves to a known local file are kept.
 * The call is idempotent; calling it again replaces that one map.
 */
export function initSubtitles(entries: VideoEntry[], kioskId?: KioskId): void {
  const set = videoSetFor(kioskId);
  const matched: VideoEntry[] = [];
  const dropped: string[] = [];

  let real = 0;
  for (const e of entries) {
    // A row the sheet marks "no video" has no file to look for; it is kept so
    // `Key#n` positions and "keep the current clip" both work (see noVideo).
    if (e.noVideo) {
      matched.push(e);
      continue;
    }
    // An entry may name the ONE set it belongs to (older SQLite-cached rows
    // from the retired sheet table carried this; the API itself never does).
    // Silently skip another venue's row: not a misconfiguration, so no warn.
    if (e.set && e.set !== set) continue;
    if (findFile(e.file, set)) {
      matched.push(e);
      real += 1;
    }
    else dropped.push(`${e.key}=${e.file}`);
  }

  // Entries whose video file stem matches no local file are dropped, but listed
  // so a bad admin edit / a clip that never made it onto this machine is visible
  // instead of the subtitle just silently never appearing.
  //
  // ONE grouped warning, not one per entry: a machine mid-rollout can be missing
  // dozens of files and would otherwise open with dozens of near-identical
  // console lines that bury everything else.
  if (dropped.length > 0) {
    console.warn(
      `[videoMap] ${dropped.length}/${entries.length} subtitles dropped — no local video in "${set}"`,
      dropped,
    );
  }

  // NOTHING matched, yet the folder has videos in it. This is the one failure
  // that looks like a design decision from the outside: the display quietly
  // falls back to the generic attract wall, which has no captions and does not
  // follow the touch screen, so it reads as "subtitles are broken and the video
  // is stuck" rather than "these file names don't line up". Print both lists
  // side by side — the answer is always visible in the first two rows.
  // The lists go INTO the message string: main.log (via spyRendererConsole)
  // prints an object argument as "[object Object]", which hid exactly the two
  // lists this line exists to show.
  if (real === 0 && FILES_BY_SET[set].length > 0) {
    const expected = entries.filter((e) => !e.noVideo).slice(0, 10).map((e) => `${e.file}.mp4`);
    const onDisk = FILES_BY_SET[set].slice(0, 10).map((f) => `${f.folder}/${f.name}`);
    console.error(
      `[videoMap] NO subtitle matched any video in "${set}". The clip names in the ` +
        `subtitle data and the files on disk are different — compare these two lists. ` +
        `Until they agree the customer display shows the generic wall: no subtitles, ` +
        `and the same loop on every screen.\n  expected by data: ${expected.join(', ')}` +
        `\n  found on disk:    ${onDisk.join(', ')}`,
    );
  }

  if (real === 0) return;
  // Replace only this set's maps (the call is idempotent per set).
  BY_KEY = { ...BY_KEY, [set]: buildByKey(matched) };
  BY_BUTTON = { ...BY_BUTTON, [set]: buildByButton(matched) };
}

/**
 * 제주 CMS playKey → app playKey, for the rows where the suffix does NOT mean
 * "the next clip of the same key". The CMS carries the sheet's keys verbatim,
 * including its typos and its handful of `-N` suffixes that name a DIFFERENT
 * SCREEN (the 재생조건 column reads 관심사 선택 / 추천 코스 확인 for
 * AISearch-2/-3, 숙소 목록 / 숙소 상세 for ToStay-2/-3, 이벤트 → 카테고리 선택
 * for Event-3). Every other `-N` really is the clip index (`Default-1`…`-10`,
 * `TaxFree-1`…`-4`) and is handled generically below. Mirrors what
 * scripts/sync-sheet.mjs's JEJU_KEY_ALIASES did at generation time; harmless
 * when the CMS keys are already clean (nothing matches).
 */
const JEJU_API_KEY_ALIASES: Record<string, string> = {
  // Typo in the sheet's Key column. Aliased WITH its index, so it still sorts as
  // the second 운항정보 clip instead of jumping ahead of FlightInfo-1.
  'FlightInf-2': 'FlightInfo-2',
  'WITH Market': 'Market',
  'Rent Car': 'RentCar',
  'k=drama': 'KDrama',
  'To eat Market': 'ToEat',
  'To eat Market_Category': 'ToEat_Category',
  'To eat Market_Detail': 'ToEat_Detail',
  'AISearch-2': 'AISearch_Category',
  'AISearch-3': 'AISearch_Detail',
  'Event-3': 'Event_Category',
  'ToStay-2': 'ToStay_Category',
  'ToStay-3': 'ToStay_Detail',
};

/**
 * A 제주 home-cycle row: `Default-3`, or a seasonal clip slotted among them as
 * `Default-<name>-N` (`Default-Christmas-1`). Both belong to the one `Default`
 * cycle; the generic `-N` strip alone would file the seasonal ones under
 * `Default-Christmas`, a key no screen asks for.
 */
const JEJU_HOME_KEY = /^Default(?:-.+)?$/;

/** Layouts whose sheet writes `Key-N` for the N-th clip of one key (see below). */
function usesClipIndexKeys(layout: KioskLayoutId): boolean {
  return isJejuLayout(layout) || layout === 'LOTTE';
}

/**
 * Normalize 제주 / 롯데 API playKeys to the form this module addresses.
 *
 * The CMS carries the sheet's keys verbatim — `Default-1`…`Default-10`,
 * `TaxFree-1`…`-4` — where the trailing `-N` is the clip INDEX within one key,
 * not a distinct key. Left unstripped, `Default` resolves nothing and every
 * `Key#N` tab lookup misses. The suffix is also the ONLY reliable ordering:
 * the API returns rows alphabetically (`Default-1`, `Default-10`, `Default-2`,
 * …) with sortOrder 0 on every row — so it becomes the entry's sortOrder and
 * each key's clips are re-sorted numerically (the home cycle and `Key#N`
 * addressing both depend on it).
 *
 * Resolution per key: exact alias first (suffixes that mean a different
 * screen, and typos — see JEJU_API_KEY_ALIASES), then the Greeting sub-tab
 * collapse (`Greeting-2-N` → `Greeting_Hobby`, `-3-N` → `Greeting_Stretching`;
 * the kiosk reports the TAB, not the sub-tab, so a tab's clips cycle on it),
 * then the generic clip-index strip.
 *
 * 제주's home cycle is the one exception to number order: it plays the sheet's
 * `Default…` rows TOP TO BOTTOM. The operators slot seasonal clips between the
 * numbered ones there (`Default-2`, `Default-Christmas-1`, `Default-3`, …, the
 * same clip on several rows), so the row order is the only thing that says where
 * each one goes — see {@link JEJU_HOME_KEY}.
 *
 * 제주 and 롯데 only: the `-N` convention is VideoSubtitle_귤이's (and
 * VideoSubtitle_LOCI's, which copied it), and other venues' live keys must not be
 * rewritten on the chance one ends in a dash-number.
 */
export function normalizeClipIndexKeys(entries: VideoEntry[], kioskId?: KioskId): VideoEntry[] {
  if (kioskId == null || !usesClipIndexKeys(getKioskLocation(kioskId).layout)) return entries;
  // The aliases fix 귤이 sheet keys only (`AISearch-2` is 제주's 관심사 단계; 롯데's
  // AISearch-2 is the 코스 결과 clip and must stay an index).
  const isJeju = isJejuLayout(getKioskLocation(kioskId).layout);
  const aliases: Record<string, string> = isJeju ? JEJU_API_KEY_ALIASES : {};

  const normalizeOne = (e: VideoEntry): VideoEntry => {
    const trimmed = e.key.trim();
    // An alias can itself carry a clip index (`FlightInf-2` → `FlightInfo-2`), so
    // it feeds the rules below rather than returning early.
    const raw = aliases[trimmed] ?? trimmed;
    let m = /^Greeting-2(?:-(\d+))?$/.exec(raw);
    if (m) return { ...e, key: 'Greeting_Hobby', sortOrder: m[1] ? Number(m[1]) : e.sortOrder };
    m = /^Greeting-3(?:-(\d+))?$/.exec(raw);
    if (m) return { ...e, key: 'Greeting_Stretching', sortOrder: m[1] ? Number(m[1]) : e.sortOrder };
    m = /-(\d+)$/.exec(raw);
    if (m) return { ...e, key: raw.slice(0, -m[0].length), sortOrder: Number(m[1]) };
    return raw === e.key ? e : { ...e, key: raw };
  };

  // Group by normalized key (first-appearance order), sorting each key's clips
  // by their index. Cross-key order is irrelevant (buildByKey regroups), but
  // within-key order is what the home cycle and `Key#N` addressing read.
  const groups = new Map<string, VideoEntry[]>();
  const home: { entry: VideoEntry; row: number }[] = [];
  for (const e of entries) {
    const n = normalizeOne(e);
    if (isJeju && JEJU_HOME_KEY.test(e.key.trim())) {
      home.push({ entry: { ...n, key: 'Default' }, row: e.sortOrder ?? 0 });
      continue;
    }
    const list = groups.get(n.key) ?? [];
    list.push(n);
    groups.set(n.key, list);
  }
  // A sheet row's sortOrder is its position in the tab. The CMS has 0 on every row
  // (and lists them alphabetically), so there the clip number still decides.
  home.sort((a, b) => a.row - b.row || (a.entry.sortOrder ?? 0) - (b.entry.sortOrder ?? 0));
  const out: VideoEntry[] = home.map((h, i) => ({ ...h.entry, sortOrder: i + 1 }));
  for (const list of groups.values()) {
    list.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    out.push(...list);
  }
  return out;
}

function clipsForKey(
  byKey: Map<string, VideoEntry[]>,
  key: string,
  lang: Lang,
  set: VideoSet,
): DisplayClip[] {
  const clips: DisplayClip[] = [];
  for (const e of byKey.get(key) ?? []) {
    if (e.noVideo) continue;
    const url = resolveUrl(e.file, set);
    if (url) clips.push(toClip(e, url, lang));
  }
  return clips;
}

/** Kiosk screen id → VideoSubtitle key. */
const SCREEN_TO_VIDEO_KEY: Record<string, string> = {
  home: 'Default',
  ai_search: 'AISearch',
  ai_result: 'AISearch_Category',
  ai_detail: 'AISearch_Detail',
  events: 'Event',
  eat: 'ToEat',
  shop: 'ToBuy',
  museum: 'ToGallery',
  taxfree: 'TaxFree',
  about: 'Here',
  hello: 'Greeting',
  help: 'ToHelp',
  map: 'Map',
  exchange: 'Exchange',
  transport: 'Transport',
  lodging: 'ToStay',
  palace: 'Palace',
  restroom: 'Toilet',
  search: 'Search',
  detail: 'Default',
  // Language screen is handled separately in clipsForScreen using the `lang`
  // param to pick ChangeLanguage_KR/EN/JP/CH — no static entry here.
  photo: 'Photo_Creating',
  /* The AR flow's later stages. Only 제주 splits them (its sheet authors a clip
     per stage); everywhere else they resolve to the same Photo_Creating the
     flow has always shown, so reporting them changes nothing here. */
  photo_guide: 'Photo_Creating',
  photo_creating: 'Photo_Creating',
  photo_complete: 'Photo_Creating',

  // Category sub-state (broadcast by list screens when a category tab is active).
  eat_category: 'ToEat_Category',
  shop_category: 'ToBuy_Category',
  museum_category: 'ToGallery_Category',
  lodging_category: 'ToStay_Category',
  help_category: 'ToHelp_Category',
  events_category: 'ToEvent_Category',
  transport_category: 'Transport_Category',

  // Per-source detail pages (reported by InsadongDetail as `<from>_detail`).
  eat_detail: 'ToEat_Detail',
  shop_detail: 'ToBuy_Detail',
  museum_detail: 'ToGallery_Detail',
  lodging_detail: 'ToStay_Detail',
  help_detail: 'ToHelp_Detail',
  palace_detail: 'Palace_Detail',
  search_detail: 'Search_Detail',
  ai_result_detail: 'AISearch_Detail',

  // Photo sub-pages reported by HanbokSelect.
  hanbok_explain: 'HanbokExplain',

  // Greeting (안녕 인사) tabs reported by InsadongHello.
  hello_hobby: 'Greeting_Hobby',
  hello_stretch: 'Greeting_Stretching',
};

/**
 * Hwaseong (W005) screen→key mapping. Language screen is handled separately
 * in clipsForScreen using the `lang` param to pick ChangeLanguage_KR/EN/JP/CH.
 */
const HWASEONG_SCREEN_TO_VIDEO_KEY: Record<string, string> = {
  home:        'Default',
  search:      'Search',
  detail:      'Default',     // generic detail — can't distinguish context at screen level
  language:    'Default',     // overridden per-lang below
  restroom:    'Toilet',
  transport:   'TrafficInfo',
  market:              'Default',     // 전국시장 — no dedicated key in sheet
  market_detail:       'Default',
  events:              'Event',
  food_court:          'ToEat',
  food_court_category: 'ToEat_Category',
  food_court_detail:   'ToEat_Detail',
  shop:                'ToBuy',
  shop_category:       'ToBuy_Category',
  shop_detail:         'ToBuy_Detail',
  convenience:         'RestArea',
  convenience_category:'RestArea_Category',
  convenience_detail:  'RestArea_Detail',
  taxfree:             'TaxFree',
  tourism:             'Here',
  hello:               'Greeting',
  help:                'ToHelp',
  help_category:       'ToHelp_Category',
  help_detail:         'ToHelp_Detail',
  parking:             'SAMap',
  exchange:            'Exchange',
  rest_info:           'Default',
  photo:               'Photo_Creating',
  photo_guide:         'Photo_Creating',
  photo_creating:      'Photo_Creating',
  photo_complete:      'Photo_Creating',
  hanbok_explain:      'HanbokExplain',
  search_detail:       'Search_Detail',
};

/**
 * 인사동 (W001–W003) — only the screens whose 재생조건 (VideoSubtitle_Insa) names a
 * specific clip; everything else inherits SCREEN_TO_VIDEO_KEY.
 *
 * Per-TAB / per-STAGE clips are addressed by position (`Key#n`, see splitClipIndex):
 *  - TAX-FREE -1 진입 · -2 리펀드 시작 (환급신청 tab) · -4 가맹점 문의. 소개 keeps the
 *    entry clip; -3 (완료) happens inside the embedded refund app, which the kiosk
 *    cannot observe.
 *  - 여기는 인사동 -1/-2/-3 = 관광명소 / 역사 / 문화.
 *  - Exchange has ONE clip: both tabs play it (the tab ids are reported for the
 *    layouts that author a clip per tab, and unmapped they fell to the idle reel).
 *  - Search_Enter plays while the result list is up (검색 후 엔터).
 *  - 인사 뭐하지's three stages: landing → AISearch, 각 코스 선택 (the builder,
 *    reported as `ai_questions`) → AISearch_Category, 코스 추천 결과 (`ai_result`)
 *    → AISearch_Detail. The base map sends `ai_result` to _Category, and
 *    `ai_questions` had no entry at all, so the builder cut to the idle reel.
 *  - The AR flow's four stages, mirroring 제주's staging of the same Photo-1..4
 *    rows: 의상 선택 → Photo, 촬영 가이드 → Photo_SelectHanbok, 합성 대기 →
 *    Photo_Creating, 완료 → Photo_Complete.
 */
const INSADONG_SCREEN_TO_VIDEO_KEY: Record<string, string> = {
  taxfree:          'TaxFree#1',
  taxfree_refund:   'TaxFree#2',
  taxfree_merchant: 'TaxFree#4',
  about:              'Here#1',
  about_attractions:  'Here#1',
  about_history:      'Here#2',
  about_culture:      'Here#3',
  exchange_calc:    'Exchange',
  exchange_live:    'Exchange',
  search_enter:     'Search_Enter',
  ai_questions:     'AISearch_Category',
  ai_result:        'AISearch_Detail',
  photo:            'Photo',
  photo_guide:      'Photo_SelectHanbok',
  photo_creating:   'Photo_Creating',
  photo_complete:   'Photo_Complete',
  /* 안녕 인사's sub-tabs, one row each: 인사 소개 is `Greeting` row 1 and 취미생활
     K-POP is filed under `Greeting` too (row 2) — so 소개 must name its row, or
     it cycles the K-POP clip as well once that row carries a video. 골프 / 테니스
     are Greeting_Hobby 1 / 2; 건강습관's three are Greeting_Stretching 1..3. A row
     marked "no video" keeps the current clip. */
  hello:            'Greeting#1',
  hello_hobby_1:    'Greeting#2',
  hello_hobby_2:    'Greeting_Hobby#1',
  hello_hobby_3:    'Greeting_Hobby#2',
  hello_stretch_1:  'Greeting_Stretching#1',
  hello_stretch_2:  'Greeting_Stretching#2',
  hello_stretch_3:  'Greeting_Stretching#3',
  /* 기부 webview pages. */
  donation:          'Donation',
  donation_category: 'Donation_Category',
  donation_detail:   'Donation_Detail',
};

/**
 * 제주 (W008 공항 / W009 여객터미널 / W011 세계자연유산본부) screen→key mapping,
 * transcribed from VideoSubtitle_귤이's `Key (개발)` + `재생조건(Condition)` columns.
 *
 * `inherit: false`, like Hwaseong: the 제주 home grid is its own (렌트카 · 탐나오 ·
 * 지역화폐 · 크루즈 운항 · 운항정보 have no Insadong equivalent, and 미술관/고궁/
 * 교통안내 have no 제주 one), so falling through to the Insadong names would map
 * screens this venue does not have and miss the ones it does.
 *
 * The CMS's `-N` suffixes are the CLIP INDEX within one key, not distinct
 * keys — `Default-1`…`Default-10` is the ten-clip 기본화면 rotation — so
 * normalizeClipIndexKeys strips them at load (see JEJU_API_KEY_ALIASES for the
 * exceptions) and the names below are the stripped forms.
 *
 * Deliberately absent, because no 제주 screen reports them: `Donation_Category` /
 * `Donation_Detail` (기부 is a fullscreen webview, and its three sheet rows all
 * carry the same `기본화면 -> 기부 (기본 3편 순환)` condition, so `Donation` alone
 * covers the screen). Those rows still generate — they simply never resolve,
 * exactly like any other kiosk's unreachable sheet row.
 */
const JEJU_SCREEN_TO_VIDEO_KEY: Record<string, string> = {
  home:             'Default',
  search:           'Search',
  // 결과 목록이 뜼 상태 — the sheet's own 재생조건 for this row. JejuSearch
  // reports it from the keyboard's Enter, and drops back to `search` when the
  // query is cleared, so both clips stay reachable.
  search_enter:     'Search_Enter',
  search_detail:    'Search_Detail',
  detail:           'Default',      // generic detail — context comes from `<from>_detail`
  language:         'Default',      // overridden per-lang in screenKey()

  ai_search:        'AISearch',
  ai_result:        'AISearch_Category',
  // 뭐하지 -> 관심사 선택: JejuAiSearch's questionnaire stage. Both stages share
  // the `ai_search` screen, so the page reports this one itself.
  ai_questions:     'AISearch_Category',
  ai_detail:        'AISearch_Detail',
  // A course spot's 상세, opened from the course detail (JejuDetail reports
  // `<from>_detail`) — still 추천 코스 확인, not the idle reel.
  ai_detail_detail: 'AISearch_Detail',

  events:           'Event',
  events_category:  'Event_Category',

  eat:              'ToEat',
  eat_category:     'ToEat_Category',
  eat_detail:       'ToEat_Detail',
  shop:             'ToBuy',
  shop_category:    'ToBuy_Category',
  shop_detail:      'ToBuy_Detail',
  lodging:          'ToStay',
  lodging_category: 'ToStay_Category',
  lodging_detail:   'ToStay_Detail',

  /*
   * Per-TAB clips, addressed by position within their key — see splitClipIndex.
   * The 재생조건 column names the tab each one belongs to, and the landing entry
   * repeats whichever clip that page opens on.
   *
   * TAX-FREE: -1 진입 · -2 리펀드 진행 (the 환급신청 tab, where the refund is
   * carried out) · -4 가맹점 안내. 소개 has no clip of its own and keeps the entry
   * clip. -3 (처리 완료) happens inside the embedded refund app, which the kiosk
   * cannot observe, so it has no screen.
   */
  taxfree:          'TaxFree#1',
  taxfree_refund:   'TaxFree#2',
  taxfree_merchant: 'TaxFree#4',
  // 앱 탭 순서는 관광명소 · 역사 · 문화, the sheet's Here-1/2/3 are
  // 관광명소/역사/문화 — matched by MEANING, not by position.
  about:              'Here#1',
  about_attractions:  'Here#1',
  about_history:      'Here#2',
  about_culture:      'Here#3',
  // Exchange-1 환율계산기 · -2 실시간 환율. The page opens on 실시간.
  exchange:         'Exchange#2',
  exchange_calc:    'Exchange#1',
  exchange_live:    'Exchange#2',
  restroom:         'Toilet',
  /*
   * 기부 is a fullscreen webview onto the WIT Global donation app, and these
   * three keys are its PAGES, not a cycle: the sheet's Key column spells them
   * Donation / Donation_Category / Donation_Detail, and the app really does have
   * a campaign list and a campaign detail behind its entry screen.
   *
   * (Its 재생조건 column reads "기본 3편 순환" on all three rows and its 설명
   * calls them 1·2·3편째 of one key — written before those pages existed. The
   * Key column and the app agree, so the pages win.)
   *
   * DonationWebScreen reports these off the guest's own hash route; see there.
   */
  donation:          'Donation',
  donation_category: 'Donation_Category',
  donation_detail:   'Donation_Detail',
  // 위드마켓 and K-DRAMA are wired but silent: their sheet rows carry no file
  // name yet, so the generator skips them and these resolve to the Default idle
  // sequence. Filling `파일명` in VideoSubtitle_귤이 is all it takes — no code change.
  market:           'Market',
  kdrama:           'KDrama',

  hello:            'Greeting',
  // 안녕 '귤이' sub-tabs, one clip each (재생조건: 취미 탭 → K-POP / 런닝 / 테니스,
  // 건강습관 → 목·어깨 / 허리 / 기분전환). JejuHello reports the sub-tab's position;
  // the bare tab ids stay as a fallback that cycles the tab's clips.
  hello_hobby:      'Greeting_Hobby',
  hello_hobby_1:    'Greeting_Hobby#1',
  hello_hobby_2:    'Greeting_Hobby#2',
  hello_hobby_3:    'Greeting_Hobby#3',
  hello_stretch:    'Greeting_Stretching',
  hello_stretch_1:  'Greeting_Stretching#1',
  hello_stretch_2:  'Greeting_Stretching#2',
  hello_stretch_3:  'Greeting_Stretching#3',
  help:             'ToHelp',
  help_category:    'ToHelp_Category',
  help_detail:      'ToHelp_Detail',

  // 제주-only home tiles.
  rentcar:          'RentCar',
  tamnao:           'Tamnao',
  // 제주큐랑 split off 탐나오's page (W008) — no clip of its own, so it keeps the
  // one it played as 탐나오's second tab.
  jejuqrang:        'Tamnao',
  // MarketPaper-1 온누리상품권 · -2 탐나는전. The page opens on 탐나는전.
  localpay:         'MarketPaper#2',
  localpay_onnuri:  'MarketPaper#1',
  localpay_tamna:   'MarketPaper#2',
  // 운항정보 — the airport board is 항공편, the terminal's is 여객선. Both venues
  // reach the same `flights` / `cruise` screens, and each machine only has its
  // own clips on disk, so the unmatched key simply resolves to nothing there.
  flights:          'FlightInfo',
  cruise:           'FerryInfo',

  /*
   * The AR flow, one key per STAGE — VideoSubtitle_귀이 authors four and its
   * 재생조건 column names each: 촬영 버튼(의상 선택) → Photo, 촬영 가이드 →
   * Photo_SelectHanbok, AI 합성 대기(3편 순환) → Photo_Creating, 합성 완료 →
   * Photo_Complete.
   *
   * This screen used to report `photo` for the whole flow, which resolved to
   * Photo_Creating throughout — so GYULI=Photo-1, -2 and -4 were shot and
   * synced and never played. PhotoWorkflow now reports the stage it is on.
   */
  photo:            'Photo',
  photo_guide:      'Photo_SelectHanbok',
  photo_creating:   'Photo_Creating',
  photo_complete:   'Photo_Complete',
  hanbok_explain:   'HanbokExplain',
};

/**
 * Osan (W004) screen→key overrides — the home grid reorders several screens, so
 * a few resolve to different VideoSubtitle_Osaek keys than Insadong:
 *  - museum = 지역화폐 (시장화폐) → MarketPaper (not the gallery)
 *  - lodging = 뭐사지(물품) → ToBuy (same family as 식품), incl. its detail page.
 * kdrama/palace have no Osaek clip → fall back to Default.
 */
const OSAN_SCREEN_TO_VIDEO_KEY: Record<string, string> = {
  museum: 'MarketPaper',
  lodging: 'ToBuy',
  lodging_category: 'ToBuy_Category',
  lodging_detail: 'ToBuy_Detail',
};

/**
 * Per-layout screen→playKey resolution.
 *
 * `map` is consulted first; `inherit: true` means "fall through to the base
 * Insadong map when this layout has no entry" (Osan overrides only a handful of
 * screens), while `inherit: false` means the layout's map is the WHOLE story and
 * anything unlisted goes to Default (Hwaseong's grid diverges too far to inherit).
 */
interface LayoutScreenKeys {
  map: Record<string, string>;
  inherit: boolean;
}

/**
 * 롯데 (W012–W014) screen → VideoSubtitle_LOCI key. Each line follows that tab's
 * 재생조건 / Description column. `Key#N` = the N-th clip of a key (`Here-2` →
 * `Here#2`); a bare key cycles all of its clips (Default-1~10, Event-1·2, …).
 *
 * The weather clips (Weather_*) are not screens: the home weather card plays them
 * through useWeatherVideo, like every other venue.
 */
const LOTTE_SCREEN_TO_VIDEO_KEY: Record<string, string> = {
  home:              'Default',
  language:          'Default',      // overridden per-lang in screenKey()
  detail:            'Default',      // generic detail — context comes from `<from>_detail`

  search:            'Search',
  search_enter:      'Search_Enter',
  search_detail:     'Search_Detail',

  // '롯데' 뭐하지 = 영화 전후 코스: 입력(C-01) → 결과(C-02). LotteMovieCourse reports both.
  ai_search:         'AISearch#1',
  ai_result:         'AISearch#2',

  market:            'WITHMarket',
  events:            'Event',

  eat:               'ToEat',
  eat_category:      'ToEat_Category',
  eat_detail:        'ToEat_Detail',
  shop:              'ToBuy',
  shop_category:     'ToBuy_Category',
  shop_detail:       'ToBuy_Detail',

  // 상영시간표: entering plays Cinema-1, picking a 회차 Cinema-2. The home board's
  // row opens the same page but reports `cinema_info` (CinemaInfo-1·2 cycle).
  cinema:            'Cinema#1',
  cinema_session:    'Cinema#2',
  cinema_info:       'CinemaInfo',
  movie_share:       'FilmShare',
  stories:           'Story',

  // 여기는 롯데 tabs: 시설 소개 · 역사 · 주변 명소.
  about:             'Here#1',
  about_facility:    'Here#1',
  about_sights:      'Here#2',
  about_nearby:      'Here#3',

  // 건물 상세 (every 롯데 building has one) lists the building's 핫스팟 → Building-2;
  // its 지점 소개 page → Building-1. The 이벤트/핫스팟 tab page is only the fallback
  // for a building with no 상세.
  building:          'Building#2',
  building_intro:    'Building#1',
  building_events:   'Building#1',
  building_hotspots: 'Building#2',

  // 안녕 '로시': 소개 tab, then 취미생활 / 건강습관 — each lists its three stories
  // at once, so the tab cycles its three clips.
  hello:             'Greeting',
  hello_intro:       'Greeting',
  hello_hobby:       'Greeting_Hobby',
  hello_health:      'Greeting_Stretching',

  fillme:            'SmartHealth',
  restroom:          'Toilet',

  // AR 사진 — the shared PhotoWorkflow reports each stage (as on 제주).
  photo:             'Photo',
  photo_guide:       'Photo_SelectHanbok',
  photo_creating:    'Photo_Creating',
  photo_complete:    'Photo_Complete',
  hanbok_explain:    'HanbokExplain',
};

const SCREEN_KEYS_BY_LAYOUT: Record<KioskLayoutId, LayoutScreenKeys> = {
  INSADONG: { map: INSADONG_SCREEN_TO_VIDEO_KEY, inherit: true },
  NAM_INSADONG: { map: INSADONG_SCREEN_TO_VIDEO_KEY, inherit: true },
  OSAN: { map: OSAN_SCREEN_TO_VIDEO_KEY, inherit: true },
  HWASEONG: { map: HWASEONG_SCREEN_TO_VIDEO_KEY, inherit: false },
  // Both 제주 layouts read the SAME map: VideoSubtitle_귤이 is one tab for all
  // three venues, and the grid differences between them (렌트카 vs 크루즈 운항,
  // W011's 제주세계유산 trio) are extra screens, not different keys for the same
  // screen. What differs per venue is the video SET, above.
  JEJU_AIRPORT: { map: JEJU_SCREEN_TO_VIDEO_KEY, inherit: false },
  JEJU_HERITAGE: { map: JEJU_SCREEN_TO_VIDEO_KEY, inherit: false },
  // KADA has five screens and no video set, so there is nothing to map and
  // nothing worth inheriting — Insadong's screen names do not exist here.
  KADA: { map: {}, inherit: false },
  LOTTE: { map: LOTTE_SCREEN_TO_VIDEO_KEY, inherit: false },
  HYEHWA: { map: {}, inherit: false },
};

// Every kiosk carries a dedicated ChangeLanguage_* clip per UI language (all 8),
// so the language screen is resolved from `lang` directly instead of a static
// map entry — this applies uniformly to all kiosks.
function screenKey(screen: string, lang: Lang, layout: KioskLayoutId): string {
  if (screen === 'language') return changeLanguagePlayKey(lang);
  const { map, inherit } = SCREEN_KEYS_BY_LAYOUT[layout];
  const own = map[screen];
  if (own) return own;
  return (inherit ? SCREEN_TO_VIDEO_KEY[screen] : undefined) ?? 'Default';
}

function layoutOf(kioskId?: KioskId): KioskLayoutId {
  return kioskId == null ? 'INSADONG' : getKioskLocation(kioskId).layout;
}

/**
 * The base (top-level) playKey among one button's subtitles — the clip shown when
 * the button is tapped from home. A button also carries its deeper drill-in clips,
 * which extend the base playKey with a suffix (`Search` → `Search_Enter`/
 * `Search_Detail`, `ToEat` → `ToEat_Category`/`_Detail`). The base is therefore
 * the SHORTEST playKey. `sortOrder` cannot be used to tell them apart — the live
 * API returns `0` for every row (verified against W005's /subtitles response).
 */
function basePlayKeyOf(entries: VideoEntry[]): string {
  return entries.reduce((best, e) => (e.key.length < best.key.length ? e : best)).key;
}

/**
 * Ordered clips for a home button's PRIMARY (top-level) video, resolved straight
 * from its DB `buttons.id` via the API association — no screen→playKey guess.
 * Picks the button's base clip (see basePlayKeyOf) and returns every entry sharing
 * that key (ordered by sortOrder, for the rare multi-clip base). Empty when the
 * button has no subtitles (e.g. 홈/날씨/사진 on W005) or none is bundled locally,
 * so callers fall back to the legacy screen map / Default idle.
 */
function clipsForButton(buttonId: number, lang: Lang, set: VideoSet): DisplayClip[] {
  const entries = BY_BUTTON[set].get(buttonId);
  if (!entries || entries.length === 0) return [];
  const basePlayKey = basePlayKeyOf(entries);
  const sortOf = (e: VideoEntry): number => e.sortOrder ?? Number.MAX_SAFE_INTEGER;
  const clips: DisplayClip[] = [];
  for (const e of entries.filter((e) => e.key === basePlayKey).sort((a, b) => sortOf(a) - sortOf(b))) {
    const url = resolveUrl(e.file, set);
    if (url) clips.push(toClip(e, url, lang));
  }
  return clips;
}

/**
 * Ordered clips for a screen, falling back to the Default idle sequence.
 *
 * Resolution order:
 *  1. Language screen → the per-language ChangeLanguage_* clip.
 *  2. A top-level home button (buttonId supplied by navigate()) → that button's
 *     API-associated clip, resolved by DB id — the authoritative, no-guess path.
 *  3. Legacy screen→playKey map (sub-states like `eat_category`, and any button
 *     the API has no clip association for) — a safety net so nothing regresses.
 *  4. Default idle sequence.
 */
/**
 * `Key#N` — one clip WITHIN a key, 1-based, in sheet order.
 *
 * VideoSubtitle_귀이 files a clip per TAB under a single key and distinguishes
 * them only in its 재생조건 column: TaxFree-1…4 are the TAX-FREE page's stages,
 * Here-1…3 its three tabs, Exchange-1/2 and MarketPaper-1/2 their two. The
 * generator strips the `-N` suffix (it is the clip INDEX, not a key), so all of
 * them arrive grouped under one key in sheet order — which is exactly what makes
 * addressing them by position sound.
 *
 * Without this a tab press could only ever start the whole key cycling, so the
 * screen would rotate through every tab's clip regardless of which tab is open.
 *
 * An index past the end falls through to the Default sequence like any other
 * unresolved key, so a sheet that loses a row degrades instead of going blank.
 */
function splitClipIndex(key: string): { key: string; clip: number | null } {
  const hash = key.indexOf('#');
  if (hash < 0) return { key, clip: null };
  const n = Number(key.slice(hash + 1));
  return { key: key.slice(0, hash), clip: Number.isFinite(n) && n > 0 ? n : null };
}

/**
 * A screen's OWN clips — the map path of clipsForScreen without the Default
 * fallback. Shared with the prefetch helpers below, which must know whether a
 * screen really resolves something (a fallback URL would make every unfilled
 * sheet row "prefetch" the idle reel that is already playing).
 */
function ownClipsForScreen(screen: string, lang: Lang, kioskId?: KioskId): DisplayClip[] {
  const set = videoSetFor(kioskId);
  const { key, clip } = splitClipIndex(screenKey(screen, lang, layoutOf(kioskId)));
  if (clip == null) return clipsForKey(BY_KEY[set], key, lang, set);
  // By POSITION over every row of the key, no-video placeholders included — the
  // n-th row of the sheet is the n-th state, whether or not it has a clip.
  const e = BY_KEY[set].get(key)?.[clip - 1];
  if (!e || e.noVideo) return [];
  const url = resolveUrl(e.file, set);
  return url ? [toClip(e, url, lang)] : [];
}

/**
 * The caption for a screen whose state the sheet lists with NO clip ("display
 * no video" / "영상 없음. 기존 영상 그대로 재생"), or `null` when the screen has
 * its own clip. The display then leaves whatever is playing alone instead of
 * cutting to the idle reel — but the row still carries its OWN subtitle (the
 * 환급 진행 / 가맹점 / 테니스 lines), which goes over the held video. Returning
 * only "keep playing" left the previous screen's caption up on all ten such rows.
 */
export function heldStateCaption(
  screen: string,
  lang: Lang,
  kioskId?: KioskId,
): { subtitle: string; label: string } | null {
  if (screen === 'language') return null;
  const set = videoSetFor(kioskId);
  const { key, clip } = splitClipIndex(screenKey(screen, lang, layoutOf(kioskId)));
  const list = BY_KEY[set].get(key) ?? [];
  const row = clip != null ? list[clip - 1] : list.length > 0 && list.every((e) => e.noVideo) ? list[0] : undefined;
  if (!row?.noVideo) return null;
  return { subtitle: pickText(row.subtitle, lang), label: pickText(row.label, lang) };
}

export function clipsForScreen(
  screen: string,
  lang: Lang,
  kioskId?: KioskId,
  buttonId?: number | null,
): DisplayClip[] {
  const set = videoSetFor(kioskId);
  const byKey = BY_KEY[set];

  /*
   * The picked language's own clip — eight keys, eight files, chosen from `lang`
   * rather than a static map entry.
   *
   * It LOOPS while the visitor stays on 언어선택, and that is deliberate:
   * VideoSubtitle_귀이's 재생조건 says 직후 1회 재생, but the operators asked
   * (2026-09-10) to keep it repeating instead. Playing once would need
   * AiModelVideoWall's `playOnce` + an `onDone` handing back to Default — the
   * way the weather clips already work — so do NOT "fix" this to match the
   * sheet without asking; the divergence is the answer, not an oversight.
   */
  if (screen === 'language') {
    const clips = clipsForKey(byKey, changeLanguagePlayKey(lang), lang, set);
    return clips.length > 0 ? clips : clipsForKey(byKey, 'Default', lang, set);
  }

  // Top-level home button → resolve its clip by DB id (API-driven). Sub-state
  // screens (category/detail/hello tabs) carry no buttonId, so they skip this.
  //
  // NOT on 제주: its sheet files several tab/stage clips under one key and the
  // screen map addresses them by position (`TaxFree#1`, `Here#2`, …) per the
  // 재생조건 column. The by-button path would return the whole key group — all
  // four TAX-FREE stage clips cycling on entry — so the map stays authoritative.
  // 롯데 writes its sheet the same way (`Here-1/2/3`, `Building-1/2`), so it too.
  if (buttonId != null && !usesClipIndexKeys(layoutOf(kioskId))) {
    const byId = clipsForButton(buttonId, lang, set);
    if (byId.length > 0) return byId;
    // else fall through: this button has no API-associated clip → legacy map.
  }

  const clips = ownClipsForScreen(screen, lang, kioskId);
  return clips.length > 0 ? clips : clipsForKey(byKey, 'Default', lang, set);
}

/**
 * Prefetch candidates — making the customer display's switch INSTANT.
 *
 * The wall's cut is only as fast as the incoming clip's first decoded frame:
 * on a screen change the new file is opened, its moov parsed and its first
 * GOP decoded, and until then the outgoing clip stays on screen. Venues whose
 * clips decode instantly never notice; 제주's per-tab clips (`TaxFree#2`,
 * `Here#3`, …) made the gap visible on every tab press. The cure is to have
 * the likely-next files already warm before they are asked for, so the load
 * pipeline starts from cache instead of cold disk.
 *
 * A screen's "family" is everything sharing its first name segment — exactly
 * how this module names drill-in states (`taxfree`/`taxfree_refund`/
 * `taxfree_merchant`, `about_history`, `hello_hobby_2`, `search_enter`) — so
 * the family of the CURRENT screen is precisely the set of clips one tap can
 * reach without going through home.
 */
const familyOf = (screen: string): string => screen.split('_', 1)[0]!;

/** Every screen id the layout can report (own map + inherited base map). */
function mappedScreens(layout: KioskLayoutId): string[] {
  const { map, inherit } = SCREEN_KEYS_BY_LAYOUT[layout];
  return [...new Set([...Object.keys(map), ...(inherit ? Object.keys(SCREEN_TO_VIDEO_KEY) : [])])];
}

/**
 * URLs one tab press away from `screen` (same family), in map order, excluding
 * clips the current screen already plays and the Default reel (already looping
 * or a breath away from cache at all times). The first entry is the wall's
 * back-layer warm candidate; the rest are cache-warmed by <ClipPrefetch>.
 */
export function siblingClipUrls(screen: string, lang: Lang, kioskId?: KioskId): string[] {
  const layout = layoutOf(kioskId);
  const set = videoSetFor(kioskId);
  const fam = familyOf(screen);
  const skip = new Set<string>([
    ...ownClipsForScreen(screen, lang, kioskId).map((c) => c.url),
    ...clipsForKey(BY_KEY[set], 'Default', lang, set).map((c) => c.url),
  ]);
  const urls: string[] = [];
  for (const s of mappedScreens(layout)) {
    if (s === screen || familyOf(s) !== fam) continue;
    for (const c of ownClipsForScreen(s, lang, kioskId)) {
      if (!skip.has(c.url) && !urls.includes(c.url)) urls.push(c.url);
    }
  }
  return urls;
}

/**
 * The ENTRY clip of every mapped screen (first clip only, deduped, Default
 * excluded) — the metadata-prefetch tier, so a home-tile tap lands on a file
 * whose header and moov are already read. Cheap enough to hold for the whole
 * catalogue: metadata preload reads a few hundred KB per file, and for a
 * non-faststart mp4 it is exactly the expensive tail-seek that would otherwise
 * happen on the tap itself.
 */
export function allScreenEntryUrls(lang: Lang, kioskId?: KioskId): string[] {
  const set = videoSetFor(kioskId);
  const defaults = new Set(clipsForKey(BY_KEY[set], 'Default', lang, set).map((c) => c.url));
  const urls: string[] = [];
  for (const s of mappedScreens(layoutOf(kioskId))) {
    const first = ownClipsForScreen(s, lang, kioskId)[0];
    if (first && !defaults.has(first.url) && !urls.includes(first.url)) urls.push(first.url);
  }
  return urls;
}

/**
 * Ordered clips for an explicit subtitles playKey (e.g. `Weather_Rain`),
 * resolved in this kiosk's own video set. Unlike clipsForScreen there is NO
 * Default fallback: a caller asking for a specific clip wants that clip or
 * nothing. Empty when the key has no API entry, or when its video file isn't
 * bundled on this machine (initSubtitles drops those) — callers keep playing
 * whatever they had instead of cutting to an unrelated video.
 */
export function clipsForPlayKey(key: string, lang: Lang, kioskId?: KioskId): DisplayClip[] {
  const set = videoSetFor(kioskId);
  return clipsForKey(BY_KEY[set], key, lang, set);
}

/** The idle/attract sequence (Default). */
export function idleClips(lang: Lang, kioskId?: KioskId): DisplayClip[] {
  const set = videoSetFor(kioskId);
  return clipsForKey(BY_KEY[set], 'Default', lang, set);
}
