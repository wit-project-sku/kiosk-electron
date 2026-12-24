import type { FootfallBucket } from '@shared/types/footfall';
import {
  FOOTFALL_RETENTION_DAYS,
  FOOTFALL_UPLOAD_HOUR,
  FOOTFALL_UPLOAD_MINUTE,
} from '@shared/config/footfall';
import { createLogger } from '@main/core/logger';
import { witteriaApiBase } from '@main/core/apiBase';
import type { KioskService } from '@main/services/KioskService';
import type { FootfallRepository } from '@main/database/repositories/FootfallRepository';
import type { FootfallService } from './FootfallService';
import {
  localDateDaysBefore,
  localDateOf,
  localIso,
  msUntilLocalTime,
  msUntilNextMinuteOfHour,
} from './time';

const log = createLogger('footfall-upload');

/** The server takes 1–200 buckets per request; a day is 24 rows, so this is generous. */
const BATCH_SIZE = 200;
/** The server's per-bucket ceiling for in/out/total — anything above is a 400. */
const MAX_COUNT = 100_000;
/** One hour. The server clamps to this anyway; sending it clamped keeps the body honest. */
const MAX_ACTIVE_SECONDS = 3600;
/** Safety bound on how many batches one run will push (≈ 8 years of backlog). */
const MAX_BATCHES = 20;
/** Give up on a stalled connection rather than hold the run open all night. */
const REQUEST_TIMEOUT_MS = 15_000;
/**
 * Two extra tries inside the nightly window, then wait for tomorrow. A kiosk
 * whose uplink is down at 21:30 is usually down for the evening; hammering it
 * every minute would just fill the log. Nothing is lost by waiting — the rows
 * stay pending and tomorrow's run sends both days.
 */
const RETRY_DELAYS_MS = [60_000, 300_000];
/**
 * Startup catch-up delay. Long enough that the kiosk has finished booting,
 * rendered, and brought its network up; short enough to land inside a service
 * visit if someone is standing there watching.
 */
const STARTUP_CATCHUP_DELAY_MS = 120_000;

/**
 * When counts are pushed.
 *  · 'nightly' (production): once a day at FOOTFALL_UPLOAD_HOUR:MINUTE (21:30).
 *  · 'hourly' (beta): at HOURLY_UPLOAD_MINUTE past every hour, so a test
 *    kiosk's numbers show up on the server within the hour instead of the
 *    next night.
 */
export type FootfallUploadSchedule = 'nightly' | 'hourly';

/**
 * Five past: the hour that just ended is closed (and flushed to SQLite at most
 * a minute later), and the run lands clear of anything scheduled on the hour.
 * The current hour goes up too, partially. That is harmless: the server upserts
 * per hour, and the row flips back to pending as it gains counts, so the next
 * run replaces it with the full total.
 */
const HOURLY_UPLOAD_MINUTE = 5;

/**
 * Which schedule this machine runs.
 *
 * `FOOTFALL_UPLOAD_SCHEDULE=hourly|nightly` in the .env wins, so one kiosk can
 * be switched either way without a rebuild. Otherwise beta builds upload hourly
 * (for testing) and every production build keeps the nightly 21:30 run.
 */
export function resolveUploadSchedule(
  env: string | undefined,
  isBeta: boolean,
): FootfallUploadSchedule {
  const raw = env?.trim().toLowerCase();
  if (raw === 'hourly' || raw === 'nightly') return raw;
  return isBeta ? 'hourly' : 'nightly';
}

/** Wire body. `total` is the number the report is actually about. */
interface FootfallUploadItem {
  bucketStart: string;
  localDate: string;
  hour: number;
  in: number;
  out: number;
  total: number;
  activeSeconds: number;
}

/**
 * A non-2xx answer. `retryable` says whether trying again within this run can
 * help: a 5xx or a dropped connection can, a 503 "before launch day" or a 404
 * "unknown kioskNum" cannot — those wait for tomorrow's run.
 */
class FootfallUploadError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

interface FootfallUploadBody {
  kioskId: string;
  kioskNum: number;
  sentAt: string;
  buckets: FootfallUploadItem[];
}

/**
 * Ships 유동인구 counts to the backend: at 21:30 local every night in
 * production, every hour on beta (see {@link resolveUploadSchedule}).
 *
 * ── Idempotency is the whole design ────────────────────────────────────
 * Every bucket is identified by (kioskId, bucketStart) and the server is
 * expected to UPSERT on that key, replacing the stored totals with the ones in
 * the body. That single property makes everything else safe: a run that times
 * out after the server committed re-sends the same rows tomorrow and changes
 * nothing; an hour that gains a visitor after it was uploaded flips back to
 * pending and is sent again with the corrected total; a kiosk offline for a week
 * sends seven days at once and the server sorts it out. Nothing here needs to
 * know whether a previous attempt got through.
 *
 * ── Endpoint ───────────────────────────────────────────────────────────
 * `POST {WITTERIA_API_BASE}/api/stats/footfall`, no auth (device call). The
 * server upserts on (kioskNum, bucketStart). 2xx = all buckets handled → mark
 * synced. Anything else leaves the rows pending: 5xx/network retry inside the
 * run, 503 (before launch day), 404 (unknown kioskNum) and 400 wait for
 * tomorrow. FOOTFALL_API_URL overrides the URL; `off` keeps counts local.
 */
export class FootfallUploader {
  private timer: NodeJS.Timeout | null = null;
  private catchupTimer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly repo: FootfallRepository,
    private readonly kiosk: KioskService,
    private readonly service: FootfallService,
    private readonly schedule: FootfallUploadSchedule = 'nightly',
  ) {}

  /**
   * `POST /api/stats/footfall` on the witteria API (follows WITTERIA_API_BASE,
   * so a stage kiosk sends to stage). FOOTFALL_API_URL still overrides it;
   * FOOTFALL_API_URL=off keeps the counts local.
   */
  private endpoint(): string | null {
    const override = process.env['FOOTFALL_API_URL']?.trim();
    if (override?.toLowerCase() === 'off') return null;
    return override || `${witteriaApiBase()}/api/stats/footfall`;
  }

  start(): void {
    if (this.timer) return;

    if (!this.endpoint()) {
      log.info('Footfall upload switched off (FOOTFALL_API_URL=off); counts stay local');
      // Still schedule: retention pruning and the "how many are waiting" log are
      // worth having, and the endpoint can appear via a .env drop + restart.
    }

    this.scheduleNext();

    // Catch up on anything a previous day failed to send, without waiting for
    // 21:30 — a kiosk rebooted at 22:00 would otherwise sit on it for a day.
    this.catchupTimer = setTimeout(() => {
      this.catchupTimer = null;
      const backlog = this.repo.listPending(1).filter((b) => b.localDate < localDateOf(new Date()));
      if (backlog.length > 0) void this.run('startup-catchup');
    }, STARTUP_CATCHUP_DELAY_MS);
    if (typeof this.catchupTimer.unref === 'function') this.catchupTimer.unref();

    log.info('Footfall uploader started', {
      schedule: this.schedule,
      at:
        this.schedule === 'hourly'
          ? `every hour at :${String(HOURLY_UPLOAD_MINUTE).padStart(2, '0')}`
          : `${String(FOOTFALL_UPLOAD_HOUR).padStart(2, '0')}:${String(FOOTFALL_UPLOAD_MINUTE).padStart(2, '0')}`,
      configured: this.endpoint() !== null,
    });
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.catchupTimer) clearTimeout(this.catchupTimer);
    this.catchupTimer = null;
  }

  private scheduleNext(): void {
    const delayMs =
      this.schedule === 'hourly'
        ? msUntilNextMinuteOfHour(HOURLY_UPLOAD_MINUTE)
        : msUntilLocalTime(FOOTFALL_UPLOAD_HOUR, FOOTFALL_UPLOAD_MINUTE);
    this.timer = setTimeout(() => {
      void this.run(this.schedule).finally(() => this.scheduleNext());
    }, delayMs);
    if (typeof this.timer.unref === 'function') this.timer.unref();
    log.debug('Next footfall upload scheduled', {
      delayMs,
      at: new Date(Date.now() + delayMs).toISOString(),
    });
  }

  private async run(trigger: string): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      // Land the in-memory buffer first — the whole point of a 21:30 run is to
      // include the hours that just happened, and the last minute of them is
      // still sitting in FootfallService.
      this.service.flush();

      const pending = this.repo.countPending();
      if (pending === 0) {
        log.debug('Footfall upload skipped; nothing pending', { trigger });
        this.prune();
        return;
      }

      const url = this.endpoint();
      if (!url) {
        log.info('Footfall counts waiting for a backend', { trigger, pending });
        return;
      }

      let attempt = 0;
      // The first attempt plus each configured retry delay.
      while (attempt <= RETRY_DELAYS_MS.length) {
        try {
          const { uploaded, saved, skipped } = await this.pushAll(url);
          this.service.recordUpload(localIso(), null);
          log.info('Footfall upload complete', { trigger, uploaded, saved, skipped, attempt });
          this.prune();
          return;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          this.service.recordUpload(localIso(), message);
          if (error instanceof FootfallUploadError && !error.retryable) {
            // 503 = before the server's launch day, 404 = this kioskNum is not
            // registered, 400 = body rejected. Retrying in a minute gives the
            // same answer; the rows stay pending for tomorrow's run.
            log.warn('Footfall upload refused; rows stay pending for tomorrow', {
              message,
              status: error.status,
            });
            return;
          }
          const delay = RETRY_DELAYS_MS[attempt];
          if (delay === undefined) {
            log.warn('Footfall upload failed; rows stay pending for tomorrow', { message });
            return;
          }
          log.warn('Footfall upload failed; retrying', { message, delay });
          await sleep(delay);
          attempt += 1;
        }
      }
    } finally {
      this.running = false;
    }
  }

  /** Push every pending bucket in batches. Throws on the first failed batch. */
  private async pushAll(
    url: string,
  ): Promise<{ uploaded: number; saved: number; skipped: number }> {
    // The machine's own id, not the site a test rig is previewing — these are
    // people who walked past THIS box. Same rule as the shot statistics.
    const kioskId = this.kiosk.identityCode();
    const kioskNum = this.kiosk.identityNum();
    let uploaded = 0;
    let saved = 0;
    let skipped = 0;

    for (let pass = 0; pass < MAX_BATCHES; pass++) {
      const batch = this.repo.listPending(BATCH_SIZE);
      if (batch.length === 0) break;

      // Snapshot each row's updated_at BEFORE the request so a crossing that
      // lands mid-flight leaves its bucket pending instead of being marked sent.
      const stamps = batch.map((bucket) => ({
        kioskId: bucket.kioskId,
        bucketStart: bucket.bucketStart,
        updatedAtBefore: this.repo.updatedAtFor(bucket.kioskId, bucket.bucketStart) ?? '',
      }));

      const result = await this.post(url, {
        kioskId,
        kioskNum,
        sentAt: localIso(),
        buckets: batch.map(toItem),
      });

      // 2xx = every bucket in the batch was handled. `skipped` ones (before the
      // launch day, or ahead of the server clock) would be skipped again on a
      // re-send, so they are marked synced along with the saved ones.
      this.repo.markSynced(stamps);
      uploaded += batch.length;
      saved += result.saved ?? 0;
      skipped += result.skipped ?? 0;

      if (batch.length < BATCH_SIZE) break;
    }

    return { uploaded, saved, skipped };
  }

  private async post(
    url: string,
    body: FootfallUploadBody,
  ): Promise<{ saved?: number; skipped?: number }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw new FootfallUploadError(
          `Footfall POST ${response.status} ${detail.slice(0, 200)}`.trim(),
          response.status,
          // 500 = DB save failed (retry); 503 = before launch day; 404/400 are final.
          response.status >= 500 && response.status !== 503,
        );
      }
      const json = (await response.json().catch(() => null)) as {
        data?: { saved?: number; skipped?: number };
      } | null;
      return json?.data ?? {};
    } catch (error) {
      if (error instanceof FootfallUploadError) throw error;
      // Network failure or timeout — worth another try inside the window.
      const message = error instanceof Error ? error.message : String(error);
      throw new FootfallUploadError(`Footfall POST failed: ${message}`, null, true);
    } finally {
      clearTimeout(timeout);
    }
  }

  /** Retention. Only ever deletes rows the backend has acknowledged. */
  private prune(): void {
    try {
      const removed = this.repo.pruneSyncedBefore(localDateDaysBefore(FOOTFALL_RETENTION_DAYS));
      if (removed > 0) log.info('Pruned old footfall buckets', { removed });
    } catch (error) {
      log.warn('Footfall prune failed', error);
    }
  }
}

function toItem(bucket: FootfallBucket): FootfallUploadItem {
  return {
    bucketStart: bucket.bucketStart,
    localDate: bucket.localDate,
    hour: bucket.hour,
    in: Math.min(bucket.inCount, MAX_COUNT),
    out: Math.min(bucket.outCount, MAX_COUNT),
    total: Math.min(bucket.totalCount, MAX_COUNT),
    activeSeconds: Math.min(Math.max(0, bucket.activeSeconds), MAX_ACTIVE_SECONDS),
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (typeof timer.unref === 'function') timer.unref();
  });
}
