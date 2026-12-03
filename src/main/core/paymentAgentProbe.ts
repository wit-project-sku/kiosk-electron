/**
 * Who answers on the payment port (127.0.0.1:8080), and the self-test line for it.
 *
 * `GET /health` on the payment agent returns `{status:'ok', outbox:{pending,
 * deadLettered}, …}`. That tells three cases apart that a bare TCP connect
 * cannot: a payment agent is up (and how many central notifications are stuck),
 * nothing listens, ANOTHER program holds the port (W005 had one), or something
 * holds it but does not answer in time (a hung agent — never treated as free).
 * An older separate agent that answers `{status:'ok'}` without `outbox` still
 * counts as a payment agent.
 */
import { request } from 'node:http';
import type { SelfTestItem } from '@shared/types/selfTest';
import type { PaymentAgentSkipReason } from './paymentAgentPlan';

export const PAYMENT_AGENT_HOST = '127.0.0.1';
export const PAYMENT_AGENT_PORT = 8080;

/** The payment agent's address — the same env overrides the health probe has always used. */
export function paymentAgentBase(): string {
  const host = process.env['PAYMENT_HTTP_HOST'] || PAYMENT_AGENT_HOST;
  const port = Number(process.env['PAYMENT_HTTP_PORT']) || PAYMENT_AGENT_PORT;
  return `http://${host}:${port}`;
}

export type PaymentAgentProbe =
  | { state: 'ok'; outboxPending: number; deadLettered: number }
  | { state: 'down' }
  | { state: 'hung' }
  | { state: 'foreign'; detail: string };

/** Classify a `/health` answer. */
export function parseHealthResponse(statusCode: number, body: string): PaymentAgentProbe {
  try {
    const json = JSON.parse(body) as { status?: unknown; outbox?: unknown };
    if (statusCode === 200 && json?.status === 'ok') {
      const outbox =
        json.outbox && typeof json.outbox === 'object'
          ? (json.outbox as Record<string, unknown>)
          : {};
      return {
        state: 'ok',
        outboxPending: Number(outbox['pending']) || 0,
        deadLettered: Number(outbox['deadLettered']) || 0,
      };
    }
  } catch {
    /* not JSON — not our agent */
  }
  return { state: 'foreign', detail: `HTTP ${statusCode}` };
}

export function probePaymentAgent(
  opts: { host?: string; port?: number; timeoutMs?: number } = {},
): Promise<PaymentAgentProbe> {
  const {
    host = process.env['PAYMENT_HTTP_HOST'] || PAYMENT_AGENT_HOST,
    port = Number(process.env['PAYMENT_HTTP_PORT']) || PAYMENT_AGENT_PORT,
    timeoutMs = 3_000,
  } = opts;
  return new Promise((resolve) => {
    let settled = false;
    const done = (p: PaymentAgentProbe): void => {
      if (settled) return;
      settled = true;
      resolve(p);
    };
    const req = request(
      { host, port, path: '/health', method: 'GET', timeout: timeoutMs },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          if (body.length < 4_096) body += chunk;
        });
        res.on('end', () => done(parseHealthResponse(res.statusCode ?? 0, body)));
        res.on('error', () => done({ state: 'down' }));
      },
    );
    req.on('timeout', () => {
      req.destroy();
      // Connected (or connecting) but no answer: the port is NOT free.
      done({ state: 'hung' });
    });
    req.on('error', (err: NodeJS.ErrnoException) => {
      // Something accepted the connection but did not speak HTTP → another program.
      if (err.code === 'ECONNRESET' || err.code === 'HPE_INVALID_CONSTANT') {
        done({ state: 'foreign', detail: err.code });
      } else {
        done({ state: 'down' });
      }
    });
    req.end();
  });
}

/** What the embedded agent's supervisor knows (PaymentAgentManager.status). */
export interface PaymentAgentStatus {
  /** Embedded agent wanted on this machine (start() called, not stopped). */
  active: boolean;
  /** Why it is not wanted, when the plan said no. */
  skipReason: PaymentAgentSkipReason | null;
  running: boolean;
  /** Respawns since start. */
  restarts: number;
  /** Last error line the agent printed (clipped). */
  lastError: string | null;
  /** Who held the port when the supervisor last looked (it then does not spawn). */
  portHeldBy: 'payment-agent' | 'other' | 'unresponsive' | null;
}

const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n)}…` : s);

/** The PAYMENT self-test item from a probe and the supervisor state. */
export function paymentSelfTestItem(
  probe: PaymentAgentProbe,
  agent: PaymentAgentStatus,
  ms: number,
): SelfTestItem {
  const who = agent.active ? '내장' : '외부';
  if (probe.state === 'ok') {
    if (probe.deadLettered > 0) {
      return {
        name: 'PAYMENT',
        result: 'FAIL',
        message: `결제 기록 서버 전송 포기 ${probe.deadLettered}건(${who} 결제 프로그램) — 결제 내역 대조 필요`,
      };
    }
    return {
      name: 'PAYMENT',
      result: 'PASS',
      ms,
      message:
        probe.outboxPending > 0
          ? `${who} 결제 프로그램 · 서버 전송 대기 ${probe.outboxPending}건`
          : `${who} 결제 프로그램`,
    };
  }
  if (probe.state === 'foreign') {
    return {
      name: 'PAYMENT',
      result: 'FAIL',
      message: `8080 을 결제 프로그램이 아닌 다른 프로그램이 쓰는 중(${probe.detail})`,
    };
  }
  if (probe.state === 'hung') {
    return {
      name: 'PAYMENT',
      result: 'FAIL',
      message: agent.running
        ? '내장 결제 프로그램(8080)이 멈춤 — 자동 재시작 대기'
        : '8080 을 잡은 프로그램이 응답하지 않음(멈춤) — 재부팅 필요',
    };
  }
  if (agent.skipReason === 'no-terminal-id') {
    return {
      name: 'PAYMENT',
      result: 'FAIL',
      message:
        '내장 결제 프로그램을 켜지 못함 — 이 지점의 단말기 ID 없음(paymentTerminals.ts 또는 provision-payment.ps1)',
    };
  }
  if (agent.active) {
    const why = agent.lastError
      ? clip(agent.lastError, 120)
      : agent.restarts > 0
        ? `재시작 ${agent.restarts}회`
        : '시작되지 않음';
    return {
      name: 'PAYMENT',
      result: 'FAIL',
      message: `내장 결제 프로그램(8080)이 응답하지 않음 — ${why}`,
    };
  }
  return {
    name: 'PAYMENT',
    result: 'FAIL',
    message: '카드 결제 프로그램(8080)이 응답하지 않음 — 외부 결제 프로그램이 꺼져 있음',
  };
}
