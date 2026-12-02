import { z } from 'zod';
import { createLogger } from '@main/core/logger';
import { parseOrThrow } from '@main/services/validation';
import type { DonationPayRequest, DonationPaymentOutcome } from '@shared/types/donation';

const log = createLogger('donation-payment');

/**
 * The payment agent's address. Same env overrides PaymentAgentManager starts the
 * agent with (PAYMENT_HTTP_HOST / PAYMENT_HTTP_PORT), so both always agree.
 */
export function paymentAgentBase(): string {
  const host = process.env['PAYMENT_HTTP_HOST'] || '127.0.0.1';
  const port = Number(process.env['PAYMENT_HTTP_PORT']) || 8080;
  return `http://${host}:${port}`;
}

/** The terminal waits for the card; the web app gave it the same 180 s. */
export const DONATION_PAYMENT_TIMEOUT_MS = 180_000;
/** Cancelling a waiting terminal answers fast — the web app's 30 s. */
export const DONATION_CANCEL_TIMEOUT_MS = 30_000;

const PAY_PATH = '/api/donations/payments';
const CANCEL_PATH = '/api/donations/payments/cancel-pending';

/** The agent's own "terminal timed out" code (TL3800 TIMEOUT, HTTP 504). */
const AGENT_TIMEOUT_CODE = 'TL3800_5002';

const payRequestSchema = z.object({
  merchantUid: z.string().trim().min(1).max(100),
  campaignId: z.number().int().positive(),
  totalAmount: z.number().int().positive(),
  paymentMethod: z.enum(['CARD', 'KAKAO', 'NAVER']),
  type: z.enum(['NGO', 'SCHOOL']),
});

const cancelRequestSchema = z.object({ merchantUid: z.string().trim().min(1).max(100) });

interface AgentEnvelope {
  success?: boolean;
  message?: string;
  errorCode?: string;
  data?: { message?: unknown } | null;
}

/**
 * 기부 card payments through the local payment agent (127.0.0.1:8080), called
 * from main instead of the donation web page. Every ending of a payment comes
 * back as a DonationPaymentOutcome — only a malformed request throws.
 */
export class DonationPaymentClient {
  async pay(request: DonationPayRequest): Promise<DonationPaymentOutcome> {
    const body = parseOrThrow(payRequestSchema, request);
    return this.post(PAY_PATH, body, DONATION_PAYMENT_TIMEOUT_MS, body.merchantUid);
  }

  async cancelPending(request: { merchantUid: string }): Promise<DonationPaymentOutcome> {
    const body = parseOrThrow(cancelRequestSchema, request);
    return this.post(CANCEL_PATH, body, DONATION_CANCEL_TIMEOUT_MS, body.merchantUid);
  }

  private async post(
    path: string,
    payload: object,
    timeoutMs: number,
    merchantUid: string,
  ): Promise<DonationPaymentOutcome> {
    // A timer rather than AbortSignal.timeout: the abort reason tells our timeout
    // apart from a dropped connection, and fake timers can drive it in tests.
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    let outcome: DonationPaymentOutcome;
    try {
      const res = await fetch(`${paymentAgentBase()}${path}`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      outcome = classify(res.status, res.ok, await res.text().catch(() => ''));
    } catch {
      // Refused, reset, DNS … or our own abort.
      outcome = timedOut ? { kind: 'timeout' } : { kind: 'connection' };
    } finally {
      clearTimeout(timer);
    }

    const level = outcome.kind === 'ok' ? 'info' : 'warn';
    log[level]('donation payment answer', {
      path,
      merchantUid,
      kind: outcome.kind,
      ...(outcome.kind === 'declined' ? { errorCode: outcome.errorCode } : {}),
    });
    return outcome;
  }
}

function classify(status: number, ok: boolean, text: string): DonationPaymentOutcome {
  let body: AgentEnvelope = {};
  if (text.trim()) {
    try {
      const parsed: unknown = JSON.parse(text);
      body = parsed && typeof parsed === 'object' ? (parsed as AgentEnvelope) : {};
    } catch {
      // Not JSON: something other than the payment agent holds the port.
      return { kind: 'connection' };
    }
  }

  if (ok && body.success !== false) {
    const data = body.data?.message;
    return { kind: 'ok', message: typeof data === 'string' ? data : body.message || 'OK' };
  }
  if (body.errorCode === AGENT_TIMEOUT_CODE) return { kind: 'timeout' };
  return {
    kind: 'declined',
    ...(body.errorCode ? { errorCode: body.errorCode } : {}),
    message: body.message || `HTTP ${status}`,
  };
}
