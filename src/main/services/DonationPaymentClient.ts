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

/**
 * How long main waits for the card. The agent's own terminal window is 180 s
 * (TL3800_FOLLOWUP_WINDOW_MS) and starts only after its central prepare call (up
 * to 10 s), so main must outlast both: at exactly 180 s (the web app's value) a
 * card tapped at the very end could be charged after the screen said "timeout".
 */
export const DONATION_PAYMENT_TIMEOUT_MS = 210_000;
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
    const outcome = await this.post(PAY_PATH, body, DONATION_PAYMENT_TIMEOUT_MS, body.merchantUid);
    if (outcome.kind === 'timeout') {
      // We stopped waiting, so stop the terminal too: a card tapped now would be
      // charged with no donation saved behind it.
      void this.cancelPending({ merchantUid: body.merchantUid }).catch(() => undefined);
    }
    return outcome;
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
      const text = await res.text().catch(() => null);
      // A status but no readable body: we cannot tell what happened on the terminal.
      outcome = text === null ? { kind: 'connection' } : classify(res.status, res.ok, text);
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

  // Only an explicit `success: true` is a payment (the agent's BaseResponse.ok always
  // sends it). An empty 200 or someone else's JSON must never look paid.
  if (ok && body.success === true) {
    const data = body.data?.message;
    return { kind: 'ok', message: typeof data === 'string' ? data : body.message || 'OK' };
  }
  if (ok && body.success === undefined) return { kind: 'connection' };
  if (body.errorCode === AGENT_TIMEOUT_CODE) return { kind: 'timeout' };
  return {
    kind: 'declined',
    ...(body.errorCode ? { errorCode: body.errorCode } : {}),
    message: body.message || `HTTP ${status}`,
  };
}
