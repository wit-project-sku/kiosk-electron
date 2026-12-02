import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

const { DonationPaymentClient, DONATION_PAYMENT_TIMEOUT_MS } =
  await import('@main/services/DonationPaymentClient');
const { paymentAgentBase } = await import('@main/core/paymentAgentProbe');

const request = {
  merchantUid: 'DONATION_20261203_12345678',
  campaignId: 12,
  totalAmount: 10_000,
  paymentMethod: 'CARD',
  type: 'NGO',
} as const;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const firstCall = (fetch: ReturnType<typeof vi.fn>): [string, RequestInit] =>
  fetch.mock.calls[0] as [string, RequestInit];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('paymentAgentBase', () => {
  it('is the loopback agent on 8080 by default', () => {
    vi.stubEnv('PAYMENT_HTTP_HOST', '');
    vi.stubEnv('PAYMENT_HTTP_PORT', '');
    expect(paymentAgentBase()).toBe('http://127.0.0.1:8080');
  });

  it('follows the same env overrides as the health probe', () => {
    vi.stubEnv('PAYMENT_HTTP_HOST', 'localhost');
    vi.stubEnv('PAYMENT_HTTP_PORT', '9090');
    expect(paymentAgentBase()).toBe('http://localhost:9090');
  });
});

describe('DonationPaymentClient.pay', () => {
  it('posts the request to the agent and answers ok', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        json({
          success: true,
          code: 200,
          message: '기부 결제 성공',
          data: { message: '기부 결제 성공' },
        }),
      );
    vi.stubGlobal('fetch', fetch);

    await expect(new DonationPaymentClient().pay(request)).resolves.toEqual({
      kind: 'ok',
      message: '기부 결제 성공',
    });
    const [url, init] = firstCall(fetch);
    expect(url).toBe(`${paymentAgentBase()}/api/donations/payments`);
    expect(url.startsWith(paymentAgentBase())).toBe(true);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual(request);
  });

  it('answers declined with the agent error code (not a throw)', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json(
            { success: false, code: 402, errorCode: 'INSUFFICIENT', message: '잔액이 부족합니다' },
            402,
          ),
        ),
    );

    await expect(new DonationPaymentClient().pay(request)).resolves.toEqual({
      kind: 'declined',
      errorCode: 'INSUFFICIENT',
      message: '잔액이 부족합니다',
    });
  });

  it('answers declined on success:false even with HTTP 200', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(json({ success: false, errorCode: 'TL3800_4003', message: '취소' })),
    );

    await expect(new DonationPaymentClient().pay(request)).resolves.toMatchObject({
      kind: 'declined',
      errorCode: 'TL3800_4003',
    });
  });

  it('answers connection when the agent is not running (ECONNREFUSED)', async () => {
    const err = new TypeError('fetch failed', {
      cause: Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:8080'), {
        code: 'ECONNREFUSED',
      }),
    });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(err));

    await expect(new DonationPaymentClient().pay(request)).resolves.toEqual({ kind: 'connection' });
  });

  it('answers connection when something else holds the port (not JSON)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>it works</html>', { status: 200 })),
    );

    await expect(new DonationPaymentClient().pay(request)).resolves.toEqual({ kind: 'connection' });
  });

  it('answers timeout after 180 s and aborts the request', async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            signal = init.signal ?? undefined;
            signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            );
          }),
      ),
    );

    const answer = new DonationPaymentClient().pay(request);
    await vi.advanceTimersByTimeAsync(DONATION_PAYMENT_TIMEOUT_MS - 1);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    await expect(answer).resolves.toEqual({ kind: 'timeout' });
    expect(signal?.aborted).toBe(true);
    expect(DONATION_PAYMENT_TIMEOUT_MS).toBe(180_000);
  });

  it("answers timeout on the agent's own terminal timeout", async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json({ success: false, code: 504, errorCode: 'TL3800_5002', message: 'timeout' }, 504),
        ),
    );

    await expect(new DonationPaymentClient().pay(request)).resolves.toEqual({ kind: 'timeout' });
  });

  it.each([
    ['an empty merchantUid', { ...request, merchantUid: ' ' }],
    ['a zero amount', { ...request, totalAmount: 0 }],
    ['a fractional amount', { ...request, totalAmount: 10.5 }],
    ['an unknown method', { ...request, paymentMethod: 'CASH' }],
    ['an unknown type', { ...request, type: 'OTHER' }],
  ])('refuses %s before calling the agent', async (_name, bad) => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    await expect(
      new DonationPaymentClient().pay(bad as unknown as typeof request),
    ).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('DonationPaymentClient.cancelPending', () => {
  it('posts the merchantUid to cancel-pending', async () => {
    const fetch = vi.fn().mockResolvedValue(
      json({
        success: true,
        message: 'Donation payment cancel request sent.',
        data: { message: 'Donation payment cancel request sent.' },
      }),
    );
    vi.stubGlobal('fetch', fetch);

    await expect(
      new DonationPaymentClient().cancelPending({ merchantUid: request.merchantUid }),
    ).resolves.toEqual({ kind: 'ok', message: 'Donation payment cancel request sent.' });
    const [url, init] = firstCall(fetch);
    expect(url).toBe(`${paymentAgentBase()}/api/donations/payments/cancel-pending`);
    expect(JSON.parse(init.body as string)).toEqual({ merchantUid: request.merchantUid });
  });

  it('answers connection when the agent is down', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(
      new DonationPaymentClient().cancelPending({ merchantUid: 'M-1' }),
    ).resolves.toEqual({ kind: 'connection' });
  });
});
