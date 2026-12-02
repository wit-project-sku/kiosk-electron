import { randomUUID } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createLogger } from '@main/core/logger';
import { AppError } from '@main/core/AppError';
import { witteriaApiBase } from '@main/core/apiBase';
import type { FailedRequestService } from '@main/services/FailedRequestService';
import type {
  DonationPhoto,
  DonationSubmitRequest,
  DonationSubmitResult,
} from '@shared/types/donation';

const log = createLogger('donation-service');

/** A slow network must not hold the donation screen; the web app had no limit at all. */
export const DONATION_REQUEST_TIMEOUT_MS = 15_000;

const SUBMIT_PATH = '/api/donations/details';

/** failed_requests type of a save kept for night sync (SyncService leaves it to retryPendingSubmits). */
export const DONATION_SUBMIT_REQUEST_TYPE = 'donation_submit';
/** Saves re-sent per night sync run. */
const DONATION_RETRY_LIMIT = 50;

/** A kept save: the JSON part, and the photo written to disk (never bytes in SQLite). */
interface PendingSubmit {
  data: Record<string, unknown>;
  photoPath: string | null;
  mime: string | null;
}

type SendOutcome =
  | { kind: 'saved'; record: unknown }
  | { kind: 'already' }
  /** Network · timeout · 5xx · a proxy page: the server never judged it. */
  | { kind: 'retry'; message: string }
  /** The server judged it and said no (4xx) — sending the same again will not help. */
  | { kind: 'rejected'; message: string };

export interface DonationServiceOptions {
  /** Where a save that could not reach the server is kept (night sync re-sends it). */
  failedRequests?: FailedRequestService;
  /** Folder for the photos of kept saves (appPaths.donationPending). */
  pendingDir?: () => string;
}
const PHOTO_BOOTH_PATH = '/api/photo-booth';

/**
 * The reads the 기부 screens make — the same set the donation web app called
 * (commit 6282880: campaigns.ts · schools.ts · paymentHistory.ts · outfits.ts).
 * The renderer names the path, so it is held to this list: a path the screens do
 * not need cannot reach the API through this channel.
 */
const ALLOWED_GET_PATHS = [
  /^\/api\/donations\/campaigns(\/\d+)?$/,
  /^\/api\/donations\/schools(\/\d+)?$/,
  /^\/api\/donations\/payment\/history$/,
  /^\/api\/outfits$/,
];

export function isAllowedDonationGetPath(path: string): boolean {
  if (path.includes('..') || path.includes('//') || path.includes('?')) return false;
  return ALLOWED_GET_PATHS.some((re) => re.test(path));
}

interface Envelope {
  success?: boolean;
  code?: number;
  message?: string;
  data?: unknown;
}

/** The web app treated these answers to a re-sent save as "already done". */
function isAlreadySaved(message: string | undefined): boolean {
  if (!message) return false;
  const m = message.toLowerCase();
  return (
    m.includes('already') || m.includes('duplicate') || m.includes('이미') || m.includes('중복')
  );
}

/** admin-be's multipart limit; a larger photo would only be refused after the upload. */
export const DONATION_PHOTO_MAX_BYTES = 20 * 1024 * 1024;

async function readEnvelope(res: Response): Promise<Envelope> {
  const text = await res.text().catch(() => '');
  // No body (204) or a JSON `null`: an envelope with nothing in it, judged by the status.
  if (!text.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Envelope) : {};
  } catch {
    // An HTML error page from a proxy: keep the status, not a JSON parse error.
    return { success: false, message: `HTTP ${res.status}` };
  }
}

function toBlob(photo: DonationPhoto): Blob {
  const size = photo?.bytes?.byteLength;
  if (typeof size !== 'number') throw AppError.validation('donation photo has no bytes');
  if (size > DONATION_PHOTO_MAX_BYTES) {
    throw AppError.validation(`donation photo too large: ${size} bytes`);
  }
  return new Blob([photo.bytes], { type: photo.mime || 'application/octet-stream' });
}

/**
 * The admin-be donation API for the in-app 기부 screens (replacing the Vercel
 * web app's own fetches). Reads are passed through; the two writes keep the
 * web app's multipart part names so the server sees the same request.
 */
export class DonationService {
  async get(path: string, params?: Record<string, string | number>): Promise<unknown> {
    if (!isAllowedDonationGetPath(path)) {
      throw AppError.validation(`donation path not allowed: ${path}`);
    }
    const url = new URL(`${witteriaApiBase()}${path}`);
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value !== '' && value !== undefined && value !== null)
        url.searchParams.set(key, String(value));
    }
    const res = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(DONATION_REQUEST_TIMEOUT_MS),
    });
    const body = await readEnvelope(res);
    if (!res.ok || body.success === false) {
      throw new Error(body.message || `HTTP ${res.status}`);
    }
    return body.data ?? null;
  }

  constructor(private readonly options: DonationServiceOptions = {}) {}

  /**
   * Save the donation after payment (`POST /api/donations/details`): a JSON
   * `data` part plus the optional `photo` image.
   *
   * The card is already charged, so a save the server never received must not be
   * lost: on a network error, timeout or 5xx it is kept (failed_requests + the
   * photo on disk) and night sync re-sends it — the answer is `queued`. A save the
   * server refused (4xx) is thrown to the screen as before.
   */
  async submit(request: DonationSubmitRequest): Promise<DonationSubmitResult> {
    const photo = request.photo ? toBlob(request.photo) : null;
    const outcome = await this.send(request.data, photo);
    if (outcome.kind === 'saved') return { status: 'saved', record: outcome.record };
    if (outcome.kind === 'already') return { status: 'already' };
    if (outcome.kind === 'retry' && this.options.failedRequests) {
      await this.keep(request, outcome.message);
      return { status: 'queued' };
    }
    throw new Error(outcome.message);
  }

  /**
   * Night sync: re-send the kept saves. Saved or already saved → removed (and the
   * photo file deleted). Anything else stays for the next night — nothing is
   * dropped, a refused save stays visible in failed_requests. Never throws.
   */
  async retryPendingSubmits(): Promise<void> {
    const failed = this.options.failedRequests;
    if (!failed) return;
    const pending = failed.listByType(DONATION_SUBMIT_REQUEST_TYPE, DONATION_RETRY_LIMIT);
    let sent = 0;
    for (const r of pending) {
      try {
        const { data, photoPath, mime } = r.payload as unknown as PendingSubmit;
        let photo: Blob | null = null;
        if (photoPath) {
          const bytes = await readFile(photoPath).catch(() => null);
          if (bytes) photo = new Blob([bytes], { type: mime || 'image/jpeg' });
          else log.warn('kept donation photo is gone; re-sending without it', { id: r.id });
        }
        const outcome = await this.send(data, photo);
        if (outcome.kind === 'saved' || outcome.kind === 'already') {
          failed.resolve(r.id);
          if (photoPath) await rm(photoPath, { force: true }).catch(() => undefined);
          sent += 1;
        } else {
          failed.markRetried(r.id, outcome.message);
        }
      } catch (error) {
        failed.markRetried(r.id, error instanceof Error ? error.message : String(error));
      }
    }
    if (pending.length > 0) {
      log.info('donation saves re-sent', { sent, kept: pending.length - sent });
    }
  }

  private async keep(request: DonationSubmitRequest, message: string): Promise<void> {
    const failed = this.options.failedRequests!;
    const merchantUid = request.data['merchantUid'];
    // One row per payment: a second failed try of the same payment bumps the row.
    const requestId =
      typeof merchantUid === 'string' && merchantUid
        ? `donation:${merchantUid}`
        : `donation:${randomUUID()}`;
    let photoPath: string | null = null;
    if (request.photo && this.options.pendingDir) {
      const name = `${requestId.replace(/[^A-Za-z0-9_-]/g, '_')}.jpg`;
      photoPath = join(this.options.pendingDir(), name);
      try {
        await writeFile(photoPath, request.photo.bytes);
      } catch (error) {
        log.warn('could not keep the donation photo; keeping the save without it', { error });
        photoPath = null;
      }
    }
    const payload: PendingSubmit = {
      data: request.data,
      photoPath,
      mime: request.photo?.mime ?? null,
    };
    failed.record(
      DONATION_SUBMIT_REQUEST_TYPE,
      payload as unknown as Record<string, unknown>,
      message,
      requestId,
    );
  }

  private async send(data: Record<string, unknown>, photo: Blob | null): Promise<SendOutcome> {
    const form = new FormData();
    form.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }));
    if (photo) form.append('photo', photo, 'photo.jpg');

    let res: Response;
    try {
      res = await fetch(`${witteriaApiBase()}${SUBMIT_PATH}`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(DONATION_REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      return { kind: 'retry', message: error instanceof Error ? error.message : String(error) };
    }
    const body = await readEnvelope(res);
    if (res.ok && body.success !== false) return { kind: 'saved', record: body.data ?? null };
    if (isAlreadySaved(body.message)) {
      log.info('donation already saved', { status: res.status });
      return { kind: 'already' };
    }
    const message = body.message || `HTTP ${res.status}`;
    return res.status >= 500 || res.ok ? { kind: 'retry', message } : { kind: 'rejected', message };
  }

  /** Upload a photo for the phone QR (`POST /api/photo-booth`, kept an hour). Returns an absolute URL. */
  async uploadPhoto(photo: DonationPhoto): Promise<string> {
    const form = new FormData();
    form.append('images', toBlob(photo), 'photo.jpg');

    const base = witteriaApiBase();
    const res = await fetch(`${base}${PHOTO_BOOTH_PATH}`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(DONATION_REQUEST_TIMEOUT_MS),
    });
    const body = await readEnvelope(res);
    if (!res.ok || body.success === false) {
      throw new Error(body.message || `HTTP ${res.status}`);
    }
    const raw = (body.data as { imageUrl?: unknown } | null)?.imageUrl;
    const imageUrl = typeof raw === 'string' ? raw.trim() : '';
    if (!imageUrl) throw new Error('photo-booth answer has no imageUrl');
    // The URL goes into a QR and is opened on a PHONE, so it must be absolute on the API host.
    return /^https?:\/\//i.test(imageUrl)
      ? imageUrl
      : `${base}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
  }
}
