import { createServer as createHttpServer, type Server } from 'node:http';
import {
  createServer as createTcpServer,
  type AddressInfo,
  type Server as TcpServer,
} from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import {
  parseHealthResponse,
  paymentSelfTestItem,
  probePaymentAgent,
  type PaymentAgentStatus,
} from '@main/core/paymentAgentProbe';

const AGENT_HEALTH = JSON.stringify({
  status: 'ok',
  uptime: 12,
  outbox: { pending: 0, deadLettered: 0 },
  timestamp: '2026-12-02T00:00:00.000Z',
});

const servers: Array<Server | TcpServer> = [];
const sockets: Array<{ destroy: () => void }> = [];
afterEach(async () => {
  sockets.splice(0).forEach((s) => s.destroy());
  await Promise.all(servers.splice(0).map((s) => new Promise((r) => s.close(() => r(null)))));
});

function listen(server: Server | TcpServer): Promise<number> {
  servers.push(server);
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port)),
  );
}

describe('parseHealthResponse', () => {
  it('recognises the payment agent and reads its outbox', () => {
    expect(parseHealthResponse(200, AGENT_HEALTH)).toEqual({
      state: 'ok',
      outboxPending: 0,
      deadLettered: 0,
    });
    expect(
      parseHealthResponse(
        200,
        JSON.stringify({ status: 'ok', outbox: { pending: 3, deadLettered: 1 } }),
      ),
    ).toEqual({ state: 'ok', outboxPending: 3, deadLettered: 1 });
  });

  it('an older separate agent without outbox info still counts as the payment agent', () => {
    expect(parseHealthResponse(200, JSON.stringify({ status: 'ok' }))).toEqual({
      state: 'ok',
      outboxPending: 0,
      deadLettered: 0,
    });
    // @nestjs/terminus shape
    expect(
      parseHealthResponse(200, JSON.stringify({ status: 'ok', info: {}, error: {}, details: {} }))
        .state,
    ).toBe('ok');
  });

  it('anything else on the port is another program', () => {
    expect(parseHealthResponse(404, '<html>Not Found</html>')).toEqual({
      state: 'foreign',
      detail: 'HTTP 404',
    });
    expect(parseHealthResponse(200, JSON.stringify({ status: 'UP' }))).toEqual({
      state: 'foreign',
      detail: 'HTTP 200',
    });
    expect(parseHealthResponse(500, AGENT_HEALTH).state).toBe('foreign');
  });
});

describe('probePaymentAgent', () => {
  it('ok when the agent answers /health', async () => {
    const port = await listen(
      createHttpServer((req, res) => {
        res.writeHead(req.url === '/health' ? 200 : 404, { 'content-type': 'application/json' });
        res.end(req.url === '/health' ? AGENT_HEALTH : '{}');
      }),
    );
    expect(await probePaymentAgent({ port })).toEqual({
      state: 'ok',
      outboxPending: 0,
      deadLettered: 0,
    });
  });

  it('foreign when another HTTP program holds the port', async () => {
    const port = await listen(
      createHttpServer((_req, res) => {
        res.writeHead(404);
        res.end('nope');
      }),
    );
    expect(await probePaymentAgent({ port })).toEqual({ state: 'foreign', detail: 'HTTP 404' });
  });

  it('foreign when a non-HTTP program accepts and drops the connection', async () => {
    const port = await listen(createTcpServer((socket) => socket.destroy()));
    expect((await probePaymentAgent({ port })).state).toBe('foreign');
  });

  it('down when nothing listens', async () => {
    const port = await listen(createTcpServer());
    await new Promise((r) => servers.pop()!.close(() => r(null)));
    expect(await probePaymentAgent({ port })).toEqual({ state: 'down' });
  });

  it('hung — not free — when the port accepts but never answers', async () => {
    const port = await listen(createTcpServer((s) => void sockets.push(s)));
    expect(await probePaymentAgent({ port, timeoutMs: 200 })).toEqual({ state: 'hung' });
  });
});

const status = (over: Partial<PaymentAgentStatus> = {}): PaymentAgentStatus => ({
  active: false,
  skipReason: 'no-card-terminal',
  running: false,
  restarts: 0,
  lastError: null,
  portHeldBy: null,
  ...over,
});

describe('paymentSelfTestItem', () => {
  const ok = { state: 'ok', outboxPending: 0, deadLettered: 0 } as const;

  it('passes and says which program answered', () => {
    expect(paymentSelfTestItem(ok, status(), 12)).toEqual({
      name: 'PAYMENT',
      result: 'PASS',
      ms: 12,
      message: '외부 결제 프로그램',
    });
    expect(paymentSelfTestItem(ok, status({ active: true, running: true }), 5).message).toBe(
      '내장 결제 프로그램',
    );
    expect(
      paymentSelfTestItem({ ...ok, outboxPending: 2 }, status({ active: true }), 5).message,
    ).toBe('내장 결제 프로그램 · 서버 전송 대기 2건');
  });

  it('fails when payment notifications were given up on (server records may be missing)', () => {
    const item = paymentSelfTestItem({ ...ok, deadLettered: 3 }, status(), 5);
    expect(item.result).toBe('FAIL');
    expect(item.message).toContain('전송 포기 3건');
  });

  it('names another program on the port', () => {
    expect(paymentSelfTestItem({ state: 'foreign', detail: 'HTTP 404' }, status(), 5)).toEqual({
      name: 'PAYMENT',
      result: 'FAIL',
      message: '8080 을 결제 프로그램이 아닌 다른 프로그램이 쓰는 중(HTTP 404)',
    });
  });

  it('down: says why — embedded agent error, missing terminal id, or separate program off', () => {
    const down = { state: 'down' } as const;
    expect(
      paymentSelfTestItem(
        down,
        status({ active: true, lastError: 'Error: TL3800_TERMINAL_ID invalid' }),
        5,
      ).message,
    ).toBe('내장 결제 프로그램(8080)이 응답하지 않음 — Error: TL3800_TERMINAL_ID invalid');
    expect(paymentSelfTestItem(down, status({ active: true, restarts: 4 }), 5).message).toContain(
      '재시작 4회',
    );
    expect(
      paymentSelfTestItem(down, status({ active: true, skipReason: 'no-terminal-id' }), 5).message,
    ).toContain('이 지점의 단말기 ID 없음');
    expect(paymentSelfTestItem(down, status(), 5).message).toBe(
      '카드 결제 프로그램(8080)이 응답하지 않음 — 외부 결제 프로그램이 꺼져 있음',
    );
  });

  it('a hung holder is named as hung, not as "off"', () => {
    expect(paymentSelfTestItem({ state: 'hung' }, status(), 5).message).toBe(
      '8080 을 잡은 프로그램이 응답하지 않음(멈춤) — 재부팅 필요',
    );
    expect(
      paymentSelfTestItem({ state: 'hung' }, status({ active: true, running: true }), 5).message,
    ).toBe('내장 결제 프로그램(8080)이 멈춤 — 자동 재시작 대기');
  });

  it('keeps the message within the server limit', () => {
    const long = 'x'.repeat(500);
    const msg = paymentSelfTestItem(
      { state: 'down' },
      status({ active: true, lastError: long }),
      1,
    ).message!;
    expect(msg.length).toBeLessThanOrEqual(200);
  });
});
