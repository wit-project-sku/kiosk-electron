import type { Result } from '@shared/types/result';
import type { PaginatedData } from './types';

/**
 * The donation screens never fetch: every server and payment call goes through
 * main (`window.api.donations`, DonationService / DonationPaymentClient), which
 * holds the API address, the allow list and the timeouts.
 */
export class ApiError extends Error {
  readonly status?: number;
  readonly code?: number;
  readonly errorCode?: string;

  constructor(message: string, status?: number, code?: number, errorCode?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errorCode = errorCode;
  }
}

/** The preload bridge for the donation calls (read at call time, so tests can stub it). */
export function donationsApi(): Window['api']['donations'] {
  return window.api.donations;
}

/** Unwrap an IPC Result, turning a failure into ApiError(message). */
export function unwrap<T>(result: Result<T>): T {
  if (result.ok) return result.value;
  throw new ApiError(result.error?.message || 'Request was not successful');
}

/**
 * GET from the donation API — same signature as the web app's apiGet. Empty and
 * undefined query values are dropped (main drops them too); booleans become
 * strings because the IPC request only carries strings and numbers.
 */
export async function apiGet<T>(
  path: string,
  params?: Record<string, string | number | boolean | undefined>,
): Promise<T> {
  const query: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === '') continue;
    query[key] = typeof value === 'boolean' ? String(value) : value;
  }
  return unwrap(await donationsApi().get({ path, params: query })) as T;
}

/**
 * A page from the server, cleaned at the door: a null answer or a null/absent
 * `content` becomes an empty last page, so a list screen never dies on it.
 */
export function toPage<T>(data: Partial<PaginatedData<T>> | null | undefined): PaginatedData<T> {
  // Null items are dropped too: one bad row must not take the whole list down.
  const content = Array.isArray(data?.content)
    ? data.content.filter((item): item is T => item !== null && item !== undefined)
    : [];
  return {
    content,
    totalElements: data?.totalElements ?? content.length,
    totalPages: data?.totalPages ?? (content.length > 0 ? 1 : 0),
    pageNum: data?.pageNum ?? 1,
    pageSize: data?.pageSize ?? content.length,
    last: data?.last ?? true,
  };
}
