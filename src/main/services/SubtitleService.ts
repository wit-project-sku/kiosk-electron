import { createLogger } from '@main/core/logger';
import { getServiceAccount, serviceAccountProblem } from '@main/core/GoogleSyncConfig';
import { getKioskLocation } from '@shared/config/kioskLocations';
import type { VideoEntry, SubtitleApiResponse } from '@shared/types/subtitle';
import { transformSubtitleResponse } from '@shared/types/subtitle';
import type { KioskService } from './KioskService';
import type { LocalCacheService } from './LocalCacheService';
import {
  INSA_SUBTITLE_LAYOUTS,
  INSA_SUBTITLE_TAB,
  SHEET_FIRST_SUBTITLE_TABS,
  parseJejuSubtitleSheet,
  subtitleParseFor,
} from './JejuSubtitleSheet';
import { SheetsClient } from './sync/google/SheetsClient';
import { contentSheetIdFor } from './sync/GoogleSheetsSyncTransport';

const log = createLogger('subtitle-service');
const DEFAULT_API_BASE = 'https://api-v3.witmarket.net';

/** local_cache key for offline-first persistence of the entry list. */
const CACHE_KEY = 'subtitles';

/** Where the current entries came from. */
type SubtitleSource = 'api' | 'sheet';

/**
 * Fetches AI-model video subtitles (playKey, video file name, per-language
 * subtitle + title) from the witteria API. Offline-first, like weather/exchange:
 *
 *  - `start()` hydrates instantly from SQLite so the first paint has data even
 *    with no network, then fires exactly ONE network refresh for the session.
 *  - `getEntries()` awaits that in-flight refresh so the renderer never races to
 *    a premature `null` (and thus never gets stuck on the static fallback while
 *    the real data is still on the wire).
 *  - We never poll: the data changes rarely, so one request per app launch is
 *    enough, and every kiosk restarts daily. A close+reopen refreshes it.
 *
 * ── 제주: the sheet first ───────────────────────────────────────────────────
 * The venue's VideoSubtitle tab in the 제주 content spreadsheet is the source
 * (see JejuSubtitleSheet): it is where the file names and captions are
 * authored, and the CMS copy drifts from it — production carried stale file
 * names for 뭐먹지 / 지역화폐 / 화장실, so those screens resolved no clip. The
 * API is only the fallback, used when the sheet yields nothing (unreachable
 * with no sheet rows cached, or a tab with no file names yet, like W011's).
 *
 * 롯데 (W012~W014) reads VideoSubtitle_LOCI the same way, for the same reason:
 * the tab is where the 로시 rows are authored, and only the stage server carries
 * a CMS copy of them (2026-12-10).
 *
 * ── 인사동: the sheet is the source ─────────────────────────────────────────
 * The reverse order. The CMS still names the pre-refresh footage
 * (`M=hanbok01=7.2-02=…`), none of which is on the kiosks now, so its rows would
 * resolve no clip at all. VideoSubtitle_Insa_v2 is the ONLY source for now: its
 * `파일명 (개발)` names (already `…=FIN`) are what the files on disk are called
 * (see INSA_PARSE). If the sheet cannot be read the last sheet data is kept —
 * the API is never consulted, so a network blip cannot swap working rows for
 * names that match nothing.
 *
 * An UNREACHABLE API is a different case from an empty one: if what is cached
 * came from the API, it is kept rather than replaced by the sheet, so a network
 * blip can never swap real CMS data for the sheet's.
 */
export class SubtitleService {
  private entries: VideoEntry[] | null = null;
  private source: SubtitleSource | null = null;
  /** The single in-flight (or completed) refresh for this session. */
  private refreshPromise: Promise<void> | null = null;

  constructor(
    private readonly cache: LocalCacheService,
    private readonly kiosk: KioskService,
  ) {}

  /** Hydrate from cache for an instant first paint, then refresh once. */
  start(): void {
    const cached = this.cache.get(CACHE_KEY);
    const data = cached?.data as { entries?: VideoEntry[]; source?: SubtitleSource } | undefined;
    // A cache written before the sheet fallback existed carries no source; it
    // can only have come from the API.
    const source = data?.source ?? 'api';
    // 인사동 never serves API rows (they name footage no longer on the kiosks):
    // served while the sheet was unreadable, 4 of them matched a file and the
    // display played just those few clips, uncaptioned, on every screen.
    const insa = INSA_SUBTITLE_LAYOUTS.has(getKioskLocation(this.kiosk.getConfig().kioskId).layout);
    if (data && Array.isArray(data.entries) && data.entries.length > 0 && !(insa && source === 'api')) {
      this.entries = data.entries;
      this.source = source;
    }
    this.refreshPromise = this.refresh();
  }

  /**
   * Cached entries. Awaits the session's one refresh if it is still in flight,
   * so callers get the freshest available data (API result, sheet fallback, or
   * the hydrated cache if both failed). Returns `null` only when there is none.
   */
  async getEntries(): Promise<VideoEntry[] | null> {
    if (this.refreshPromise) await this.refreshPromise;
    return this.entries;
  }

  /** `null` for a venue with no CMS content (KADA) — there is nothing to ask for. */
  private endpoint(): string | null {
    const region = this.kiosk.region();
    if (!region) return null;
    const base = (process.env['WITTERIA_API_BASE'] ?? DEFAULT_API_BASE).replace(/\/+$/, '');
    return `${base}/api/kiosks/${region}/subtitles/v2`;
  }

  private async refresh(): Promise<void> {
    if (INSA_SUBTITLE_LAYOUTS.has(getKioskLocation(this.kiosk.getConfig().kioskId).layout)) {
      const fromSheet = await this.fetchSheet(false);
      if (fromSheet) {
        this.store(fromSheet, 'sheet');
        return;
      }
      // Sheet unavailable: keep what the sheet gave us last time, if anything. The
      // API is deliberately NOT consulted for 인사동 for now (its rows name footage
      // that is no longer on the kiosks); with nothing cached the display simply
      // shows the generic attract wall until the sheet is next reachable.
      log.warn('Insadong subtitle sheet unavailable; not falling back to the API');
      return;
    }
    // 제주: the sheet first. Its tab is where the operators author the file names
    // and captions, and the CMS copy has drifted from it (production named
    // `GYULI=ToBuy-1=To eat Market-1` / `MarketPaper-1` for clips that ship as
    // `GYULI=ToEatMarket-1` / `GYULI=MarketPaper-1`, so 뭐먹지 and 지역화폐 fell to
    // the idle reel). A tab with no file names yet (W011's) yields nothing and
    // falls through to the API below.
    // 롯데's VideoSubtitle_LOCI is read first for the same reason (SHEET_FIRST_SUBTITLE_TABS).
    const sheetFirst = SHEET_FIRST_SUBTITLE_TABS[getKioskLocation(this.kiosk.getConfig().kioskId).layout] != null;
    if (sheetFirst) {
      const fromSheet = await this.fetchSheet(false);
      if (fromSheet) {
        this.store(fromSheet, 'sheet');
        return;
      }
      // Sheet unreachable but its rows are cached from an earlier launch: keep
      // them rather than trading them for the CMS's names.
      if (this.source === 'sheet' && this.entries && this.entries.length > 0) {
        log.warn('Subtitle sheet unavailable; keeping the cached sheet rows');
        return;
      }
      log.warn('Subtitle sheet unavailable and nothing cached from it; falling back to the API');
    }
    const fromApi = await this.fetchApi();
    if (fromApi && fromApi.length > 0) {
      this.store(fromApi, 'api');
      log.info('Subtitles loaded from API', { count: fromApi.length });
      return;
    }
    // 제주 · 롯데 already asked the sheet above; asking again would only repeat the failure.
    if (sheetFirst) return;
    const fromSheet = await this.fetchSheet(fromApi === null);
    if (fromSheet) this.store(fromSheet, 'sheet');
    // Otherwise keep whatever was hydrated. With nothing cached either, the
    // customer display shows the generic uncaptioned attract wall.
  }

  /** The API's entries: `[]` when it answered with no rows, `null` when it could not be reached or read. */
  private async fetchApi(): Promise<VideoEntry[] | null> {
    const url = this.endpoint();
    if (!url) return null;
    log.info('Fetching subtitles from API', { url });
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as SubtitleApiResponse;
      if (!json.success || !json.data) throw new Error('Unexpected API shape');
      const entries = transformSubtitleResponse(json);
      if (entries.length === 0) log.warn('Subtitle API returned no rows', { url });
      return entries;
    } catch (err) {
      log.warn('Subtitle fetch failed (keeping cached)', { error: String(err) });
      return null;
    }
  }

  /** This venue's VideoSubtitle tab, or `null` when it does not apply or yields nothing. */
  private async fetchSheet(apiUnreachable: boolean): Promise<VideoEntry[] | null> {
    const layout = getKioskLocation(this.kiosk.getConfig().kioskId).layout;
    const insa = INSA_SUBTITLE_LAYOUTS.has(layout);
    const tab = insa ? INSA_SUBTITLE_TAB : SHEET_FIRST_SUBTITLE_TABS[layout];
    // Neither 인사동, 제주 nor 롯데: keep the cache exactly as before.
    if (!tab) return null;
    // Offline with real CMS rows cached — never trade those for the sheet's.
    if (apiUnreachable && this.source === 'api') return null;

    // The service account alone decides this, NOT getGoogleSyncConfig(): that
    // also demands GOOGLE_SHEETS_ID, which is only the night-sync on/off switch.
    // A beta build whose .env left it empty read no sheet at all, and every
    // 인사동 kiosk on it showed uncaptioned footage.
    const serviceAccount = getServiceAccount();
    const sheetId = contentSheetIdFor(layout);
    if (!serviceAccount || !sheetId) {
      log.warn('No Google Sheets access on this machine; subtitle sheet skipped', {
        tab,
        reason: serviceAccountProblem() ?? 'no content sheet for this layout',
      });
      return null;
    }
    try {
      const range = `'${tab.replace(/'/g, "''")}'!A:AZ`;
      const client = new SheetsClient({ sheetId, serviceAccount, contentRange: '', analyticsTab: '' });
      const rows = await client.getValues(range);
      const { entries, noVideo } = parseJejuSubtitleSheet(rows, subtitleParseFor(layout));
      if (entries.length === 0) {
        log.warn('Subtitle sheet has no rows with a video file name', { tab, noVideo });
        return null;
      }
      log.info('Subtitles loaded from the Google Sheet', {
        tab,
        count: entries.length,
        noVideo,
      });
      return entries;
    } catch (err) {
      log.warn('Subtitle sheet fallback failed (keeping cached)', { tab, error: String(err) });
      return null;
    }
  }

  private store(entries: VideoEntry[], source: SubtitleSource): void {
    this.entries = entries;
    this.source = source;
    this.cache.upsert(CACHE_KEY, { entries, source }, source === 'api' ? 'subtitles' : 'subtitles_sheet');
  }
}
