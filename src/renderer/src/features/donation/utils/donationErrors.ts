import { ApiError } from '../api/client';
import { PAYMENT_CONNECTION_CODE, PAYMENT_TIMEOUT_CODE } from '../api/payments';

/**
 * Server / terminal message matching lives here, not in the screens: the
 * messages are Korean server text, and the screens carry no Korean literals
 * (tests/unit/renderer/donationNoHardcodedKo.test.ts).
 */

/** The donation was already saved (409 or a "duplicate" message) — treat as success. */
export function isAlreadySavedError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  const message = error.message.toLowerCase();
  return (
    error.status === 409 ||
    error.code === 409 ||
    message.includes('already') ||
    message.includes('duplicate') ||
    message.includes('이미') ||
    message.includes('중복')
  );
}

export type CardErrorKind = 'comm' | 'timeout' | 'insufficient';

/** Which error picture the card popup shows for a failed payment. */
export function classifyCardError(error: unknown): CardErrorKind {
  if (error instanceof ApiError) {
    if (error.errorCode === PAYMENT_TIMEOUT_CODE) return 'timeout';
    if (error.errorCode === PAYMENT_CONNECTION_CODE) return 'comm';
    const code = (error.errorCode || '').toUpperCase();
    const msg = error.message || '';
    if (
      code.includes('BALANCE') ||
      code.includes('LIMIT') ||
      msg.includes('잔액') ||
      msg.includes('한도')
    )
      return 'insufficient';
    if (msg.includes('초과') || msg.includes('시간')) return 'timeout';
    return 'comm';
  }
  if (error instanceof DOMException && error.name === 'AbortError') return 'timeout';
  return 'comm';
}
