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
    const fetch = vi.fn().mockResolvedValue(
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

  it('answers timeout after 210 s, aborts the request and cancels the terminal', async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const fetch = vi.fn();
    vi.stubGlobal(
      'fetch',
      fetch.mockImplementation(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            signal ??= init.signal ?? undefined; // the pay request, not the cancel after it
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
    const calls = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls as [
      string,
      RequestInit,
    ][];
    expect(calls[1]?.[0]).toBe(`${paymentAgentBase()}/api/donations/payments/cancel-pending`);
    expect(JSON.parse(calls[1]?.[1].body as string)).toEqual({ merchantUid: request.merchantUid });
    expect(DONATION_PAYMENT_TIMEOUT_MS).toBe(210_000);
    // Outlasts the agent's 180 s terminal window + 10 s central prepare.
    expect(DONATION_PAYMENT_TIMEOUT_MS).toBeGreaterThan(190_000);
  });

  it.each([
    ['an empty 200', () => new Response('', { status: 200 })],
    ['a JSON 200 without success', () => json({})],
    ['a JSON 200 from another program', () => json({ status: 'ok' })],
  ])('never reports %s as paid', async (_name, make) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(make()));

    await expect(new DonationPaymentClient().pay(request)).resolves.toEqual({ kind: 'connection' });
  });

  it('answers connection when the body cannot be read after the status', async () => {
    const res = new Response('x', { status: 200 });
    vi.spyOn(res, 'text').mockRejectedValue(new Error('socket hang up'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res));

    await expect(new DonationPaymentClient().pay(request)).resolves.toEqual({ kind: 'connection' });
  });

  it('answers declined on a 5xx without an errorCode', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ success: false, message: '오류' }, 500)),
    );

    await expect(new DonationPaymentClient().pay(request)).resolves.toEqual({
      kind: 'declined',
      message: '오류',
    });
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
