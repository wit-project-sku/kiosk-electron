import { createLogger } from '@main/core/logger';
import { AppError } from '@main/core/AppError';
import { witteriaApiBase } from '@main/core/apiBase';
import type { DonationPhoto, DonationSubmitRequest } from '@shared/types/donation';

const log = createLogger('donation-service');

/** A slow network must not hold the donation screen; the web app had no limit at all. */
export const DONATION_REQUEST_TIMEOUT_MS = 15_000;

const SUBMIT_PATH = '/api/donations/details';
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

  /**
   * Save the donation after payment (`POST /api/donations/details`): a JSON
   * `data` part plus the optional `photo` image. Resolves to the saved record, or
   * null when the server had no body or answered that it was already saved.
   */
  async submit(request: DonationSubmitRequest): Promise<unknown> {
    const form = new FormData();
    form.append('data', new Blob([JSON.stringify(request.data)], { type: 'application/json' }));
    if (request.photo) form.append('photo', toBlob(request.photo), 'photo.jpg');

    const res = await fetch(`${witteriaApiBase()}${SUBMIT_PATH}`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(DONATION_REQUEST_TIMEOUT_MS),
    });
    const body = await readEnvelope(res);
    if (res.ok && body.success !== false) return body.data ?? null;
    if (isAlreadySaved(body.message)) {
      log.info('donation already saved', { status: res.status });
      return null;
    }
    throw new Error(body.message || `HTTP ${res.status}`);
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
