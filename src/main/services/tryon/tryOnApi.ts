import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TryOnError } from '@shared/types/tryon';

const API_BASE = 'https://tryiton.now/api/v1';
const REQUEST_TIMEOUT_MS = 30_000;

/** The file on the kiosk that holds the key, in the app's userData folder. */
export const TRYON_KEY_FILE = 'tryiton-key.txt';

/**
 * The TryItOn API key: TRYITON_API_KEY, else `tryiton-key.txt` in userData.
 *
 * ★ It must NOT go into the KIOSK_ENV secret. That becomes the `.env` inside the
 * installer, and the installers are public GitHub releases, so anyone could take
 * the key out and spend the credits. release.yml drops TRYITON_* lines for the
 * same reason. On a kiosk the key is a file that never leaves the machine.
 */
export function readTryOnKey(userData: string, env: NodeJS.ProcessEnv = process.env): string {
  const fromEnv = (env['TRYITON_API_KEY'] ?? '').trim();
  if (fromEnv) return fromEnv;
  const file = join(userData, TRYON_KEY_FILE);
  if (!existsSync(file)) return '';
  try {
    // Notepad may save a BOM, and a pasted line may keep its `NAME=` or quotes.
    const line = readFileSync(file, 'utf-8').replace(/^\uFEFF/, '').trim().split(/\r?\n/)[0] ?? '';
    return line.replace(/^TRYITON_API_KEY\s*=\s*/, '').replace(/^["']|["']$/g, '').trim();
  } catch {
    return '';
  }
}

/** A refused or failed call, already sorted into what the screen can say. */
export class TryOnApiError extends Error {
  constructor(
    readonly reason: TryOnError,
    /** TryItOn's `error.name`, or '' when there was no answer. */
    readonly apiName: string,
    message: string,
  ) {
    super(message);
  }
}

/** TryItOn's `error.name` (docs: concepts/errors) → what the visitor is told. */
export function reasonFor(status: number, apiName: string): TryOnError {
  switch (apiName) {
    case 'OutOfCredits':
      return 'no_credits';
    case 'LiveTryonBusy':
    case 'ConcurrencyLimitExceeded':
    case 'RateLimitExceeded':
      return 'busy';
    case 'Forbidden':
      return 'no_key';
    case 'ImageLoadError':
    case 'PayloadTooLarge':
      return 'bad_image';
    default:
      return status === 429 ? 'busy' : 'failed';
  }
}

/** One TryItOn call. Resolves with the JSON body, or throws {@link TryOnApiError}. */
export async function callTryOn<T>(
  key: string,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new TryOnApiError('offline', '', error instanceof Error ? error.message : String(error));
  }
  const json = (await res.json().catch(() => ({}))) as { error?: { name?: string; message?: string } };
  if (!res.ok) {
    const name = json.error?.name ?? '';
    throw new TryOnApiError(reasonFor(res.status, name), name, json.error?.message ?? `HTTP ${res.status}`);
  }
  return json as T;
}
