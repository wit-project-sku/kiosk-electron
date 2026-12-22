import { TRYON_LIVE_SECONDS, TRYON_OUTFIT_CODES } from '@shared/config/tryon';
import {
  canTakePhoto,
  initialTryOnState,
  type TryOnError,
  type TryOnLiveStart,
  type TryOnReport,
  type TryOnState,
} from '@shared/types/tryon';
import { createLogger } from '@main/core/logger';
import { callTryOn, TryOnApiError } from './tryOnApi';

const log = createLogger('tryon');

/** The big screen must ask for the stream within this long, or there is no camera. */
const DISPLAY_TIMEOUT_MS = 15_000;
/** Then the stream must show its first frame: 30 s on the primary, 45 s on the backup. */
const CONNECT_TIMEOUT_MS = 90_000;
/** Monitor 2 reports every second while live. Silent this long: its window is gone. */
const LIVE_SILENT_MS = 10_000;
/** Monitor 2 ends its own stream; main makes sure of it this much later. */
const STOP_BACKUP_MS = 3_000;
/** Nobody touched anything for this long: drop the camera even if Monitor 1 died. */
const ABANDONED_MS = 4 * 60_000;
const POLL_MS = 2_000;
/** TryItOn fails a photo job itself after 3 minutes. */
const PHOTO_TIMEOUT_MS = 200_000;
const MOCK_PHOTO_MS = 3_000;

type Listener = (state: TryOnState) => void;

export interface TryOnDeps {
  /** The API key, read on every use: the file can be added while the app runs. */
  key: () => string;
  mock: () => boolean;
  /** The outfit's public picture, which TryItOn downloads itself. */
  outfitImage: (code: string) => string | null;
  kioskId: () => string;
}

/**
 * 제주 실시간 가상 피팅 through TryItOn (https://docs.tryiton.now), lab only.
 *
 * Two paid parts: a live stream (POST /live/sessions, 1 credit per 5 s) and one
 * finished photo (POST /tryon/fashion, 1 credit). Preparing outfits is free. The
 * video itself goes from Monitor 2 straight to TryItOn's media network.
 *
 * ── Spending is bounded here ──────────────────────────────────────────
 * One session per visitor tap, each limited to TRYON_LIVE_SECONDS by TryItOn's
 * own server, and stopped from here as well whenever the flow moves on. Nothing
 * restarts by itself.
 *
 * ── Nothing about the visitor is kept ─────────────────────────────────
 * The photo is passed on and dropped; only the result's link is held, until the
 * next visitor or stop(). Never logged, never written to disk.
 */
export class TryOnService {
  private state: TryOnState = initialTryOnState();
  private readonly listeners = new Set<Listener>();
  private readonly garments = new Map<string, Promise<string>>();
  private session: { id: string; runId: number } | null = null;
  /** The run Monitor 2 already asked a stream for: one tap, one session. */
  private openedRun = 0;
  private phaseTimer: ReturnType<typeof setTimeout> | null = null;
  private abandonedTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly deps: TryOnDeps) {}

  getState(): TryOnState {
    return { ...this.state };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Prepare the outfits while the visitor reads the notice, so the start is quick. Free. */
  async prepare(): Promise<void> {
    if (this.deps.mock() || !this.deps.key()) return;
    for (const code of TRYON_OUTFIT_CODES) {
      await this.garment(code).catch((error) => log.warn('Outfit not prepared', { code, error: String(error) }));
    }
  }

  // ── Monitor 1 ─────────────────────────────────────────────────────────

  start(outfitCode: string): TryOnState {
    this.endSession();
    this.touch();
    const mock = this.deps.mock();
    this.set({
      ...initialTryOnState(),
      phase: 'connecting',
      runId: this.state.runId + 1,
      outfitCode,
      mock,
    });
    log.info('Try-on started', { runId: this.state.runId, outfitCode, mock });
    if (!mock && !this.deps.key()) this.fail('no_key', 'live');
    else this.arm(DISPLAY_TIMEOUT_MS, () => this.fail('camera', 'live'));
    return this.getState();
  }

  /** Another outfit on the running stream: free, no reconnect. */
  async switchOutfit(outfitCode: string): Promise<TryOnState> {
    this.touch();
    const { runId, phase } = this.state;
    if (phase !== 'live' || outfitCode === this.state.outfitCode) return this.getState();
    this.set({ outfitCode });
    if (this.state.mock) return this.getState();
    try {
      const garmentId = await this.garment(outfitCode);
      // Only if they are still on this stream and have not tapped a third outfit.
      if (this.state.runId === runId && this.state.outfitCode === outfitCode) this.set({ garmentId });
    } catch (error) {
      log.warn('Outfit switch failed', { outfitCode, error: String(error) });
    }
    return this.getState();
  }

  /**
   * 3·2·1, then Monitor 2 sends the picture. A running stream stays on through the
   * count, so the visitor poses in the outfit; submitPhoto ends it.
   */
  takePhoto(): TryOnState {
    this.touch();
    if (!canTakePhoto(this.state)) return this.getState();
    this.set({
      phase: 'countdown',
      secondsLeft: null,
      endedBy: null,
      resultUrl: null,
      error: null,
      errorFrom: null,
    });
    this.arm(DISPLAY_TIMEOUT_MS, () => this.fail('camera', 'photo'));
    return this.getState();
  }

  /** The visitor left the screen. */
  stop(): TryOnState {
    if (this.state.phase === 'idle') return this.getState();
    this.endSession();
    this.disarm();
    if (this.abandonedTimer) clearTimeout(this.abandonedTimer);
    this.abandonedTimer = null;
    log.info('Try-on stopped', { runId: this.state.runId, from: this.state.phase });
    this.set({ ...initialTryOnState(), runId: this.state.runId });
    return this.getState();
  }

  // ── Monitor 2 ─────────────────────────────────────────────────────────

  /** The camera is open: start the paid stream and hand its credentials over. */
  async openLive(runId: number): Promise<TryOnLiveStart> {
    if (this.state.phase !== 'connecting' || this.state.runId !== runId || this.openedRun === runId) {
      throw new TryOnApiError('failed', '', 'This run is over or already has a stream.');
    }
    this.openedRun = runId;
    this.arm(CONNECT_TIMEOUT_MS, () => this.fail('failed', 'live'));
    if (this.state.mock) return { mock: true };

    const current = (): boolean => this.state.phase === 'connecting' && this.state.runId === runId;
    try {
      const garmentId = await this.garment(this.state.outfitCode ?? '');
      if (!current()) throw new TryOnApiError('failed', '', 'The visitor left before the stream started.');
      const body = {
        garment_id: garmentId,
        max_seconds: TRYON_LIVE_SECONDS,
        // One fixed id per screen: a new start ends whatever that screen left open.
        end_user_id: `kiosk-${this.deps.kioskId()}`,
        providers: ['primary', 'backup'],
      };
      const begin = (): Promise<{ session: { id: string } }> =>
        callTryOn(this.deps.key(), 'POST', '/live/sessions', body);
      const start = await begin().catch((error: unknown) => {
        // Two starts raced for this screen; the docs say to retry once.
        if (error instanceof TryOnApiError && error.apiName === 'LiveSessionActive') return begin();
        throw error;
      });
      this.session = { id: start.session.id, runId };
      log.info('Live session open', { runId, session: start.session.id });
      if (!current()) {
        this.endSession(0);
        throw new TryOnApiError('failed', '', 'The visitor left while the stream was opening.');
      }
      this.set({ garmentId });
      return { mock: false, start };
    } catch (error) {
      if (current()) this.fail(reasonOf(error), 'live', error);
      throw error;
    }
  }

  report(report: TryOnReport): TryOnState {
    // A report can land just after the flow moved on (countdown, stop, a new run).
    const streaming = this.state.phase === 'connecting' || this.state.phase === 'live';
    if (report.runId !== this.state.runId) return this.getState();
    if (report.kind === 'error' && this.state.phase === 'countdown') {
      this.fail(report.error, 'photo');
    } else if (!streaming) {
      return this.getState();
    } else if (report.kind === 'live') {
      this.arm(LIVE_SILENT_MS, () => this.endLive('time'));
      this.set({ phase: 'live', secondsLeft: report.secondsLeft });
    } else if (report.kind === 'ended') {
      this.endLive(report.by);
    } else {
      this.fail(report.error, 'live');
    }
    return this.getState();
  }

  /** The visitor's upright, un-mirrored picture. The answer arrives as a state change. */
  submitPhoto(runId: number, personImage: string): TryOnState {
    if (this.state.phase !== 'countdown' || this.state.runId !== runId) return this.getState();
    this.endSession();
    this.disarm();
    this.set({ phase: 'generating' });
    void this.makePhoto(runId, this.state.outfitCode ?? '', personImage);
    return this.getState();
  }

  // ── Internals ─────────────────────────────────────────────────────────

  private endLive(by: 'time' | 'left'): void {
    this.endSession();
    this.disarm();
    this.set({ phase: 'ended', secondsLeft: null, endedBy: by });
  }

  private async makePhoto(runId: number, outfitCode: string, personImage: string): Promise<void> {
    const current = (): boolean => this.state.phase === 'generating' && this.state.runId === runId;
    try {
      const resultUrl = this.state.mock
        ? await sleep(MOCK_PHOTO_MS).then(() => personImage)
        : await this.runPhotoJob(outfitCode, personImage, current);
      if (current() && resultUrl) this.set({ phase: 'result', resultUrl });
    } catch (error) {
      if (current()) this.fail(reasonOf(error), 'photo', error);
    }
  }

  private async runPhotoJob(
    outfitCode: string,
    personImage: string,
    current: () => boolean,
  ): Promise<string | null> {
    const key = this.deps.key();
    if (!key) throw new TryOnApiError('no_key', '', 'No TryItOn key on this machine.');
    const { jobId } = await callTryOn<{ jobId: string }>(key, 'POST', '/tryon/fashion', {
      model_image: personImage,
      garment_image: this.imageOf(outfitCode),
      category: 'clothing',
      // `dresses` is TryItOn's word for "replace the whole outfit".
      subcategory: 'dresses',
      output_format: 'jpeg',
    });
    const started = Date.now();
    log.info('Photo job submitted', { jobId, outfitCode });
    while (Date.now() - started < PHOTO_TIMEOUT_MS) {
      await sleep(POLL_MS);
      if (!current()) return null;
      let job: { status?: string; output?: unknown[]; error?: unknown };
      try {
        job = await callTryOn(key, 'GET', `/status/${encodeURIComponent(jobId)}`);
      } catch (error) {
        // A blip while polling is not the job failing: it is still running there.
        log.warn('Photo status check failed', { jobId, error: String(error) });
        continue;
      }
      if (job.status === 'completed') {
        const url = job.output?.find((u): u is string => typeof u === 'string' && u.startsWith('https://'));
        if (!url) throw new TryOnApiError('failed', '', 'Completed without a picture.');
        log.info('Photo ready', { jobId, ms: Date.now() - started });
        return url;
      }
      if (job.status === 'failed') {
        const text = typeof job.error === 'string' ? job.error : JSON.stringify(job.error ?? '');
        throw new TryOnApiError(/image/i.test(text) ? 'bad_image' : 'failed', '', text);
      }
    }
    throw new TryOnApiError('failed', '', 'Gave up waiting for the photo.');
  }

  private imageOf(code: string): string {
    const url = this.deps.outfitImage(code);
    if (!url?.startsWith('https://')) throw new TryOnApiError('failed', '', `No public picture for outfit ${code}.`);
    return url;
  }

  /** TryItOn's id for an outfit. Asked once per picture; the server caches it too. */
  private garment(code: string): Promise<string> {
    let image: string;
    try {
      image = this.imageOf(code);
    } catch (error) {
      return Promise.reject(error);
    }
    const known = this.garments.get(image);
    if (known) return known;
    const asked = callTryOn<{ garment: { id: string } }>(this.deps.key(), 'POST', '/live/garments', {
      garment_image: image,
      category: 'clothing',
      subcategory: 'dresses',
    }).then((r) => r.garment.id);
    this.garments.set(image, asked);
    asked.catch(() => this.garments.delete(image));
    return asked;
  }

  /**
   * Make sure the paid stream is over. Monitor 2 ends it first, because only that
   * end can say "never connected" and get the held credit back.
   */
  private endSession(delayMs = STOP_BACKUP_MS): void {
    const session = this.session;
    if (!session) return;
    this.session = null;
    const key = this.deps.key();
    setTimeout(() => {
      callTryOn<{ session?: { creditsCharged?: number; seconds?: number; endReason?: string } }>(
        key,
        'POST',
        `/live/sessions/${session.id}/stop`,
      )
        .then(({ session: s }) =>
          log.info('Live session closed', {
            runId: session.runId,
            seconds: s?.seconds,
            credits: s?.creditsCharged,
            reason: s?.endReason,
          }),
        )
        .catch((error) => log.warn('Could not confirm the live session closed', { error: String(error) }));
    }, delayMs);
  }

  private fail(error: TryOnError, errorFrom: 'live' | 'photo', cause?: unknown): void {
    log.warn('Try-on failed', { error, errorFrom, cause: cause === undefined ? undefined : String(cause) });
    this.endSession();
    this.disarm();
    this.set({ phase: 'error', secondsLeft: null, error, errorFrom });
  }

  private arm(ms: number, onTimeout: () => void): void {
    this.disarm();
    this.phaseTimer = setTimeout(onTimeout, ms);
  }

  private disarm(): void {
    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    this.phaseTimer = null;
  }

  private touch(): void {
    if (this.abandonedTimer) clearTimeout(this.abandonedTimer);
    this.abandonedTimer = setTimeout(() => this.stop(), ABANDONED_MS);
  }

  private set(patch: Partial<TryOnState>): void {
    this.state = { ...this.state, ...patch };
    const snapshot = this.getState();
    for (const listener of this.listeners) listener(snapshot);
  }
}

function reasonOf(error: unknown): TryOnError {
  return error instanceof TryOnApiError ? error.reason : 'failed';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
