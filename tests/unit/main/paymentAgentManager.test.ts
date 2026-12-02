import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const probe = vi.fn();
const spawn = vi.fn();

vi.mock('electron', () => ({
  app: { isPackaged: false, getPath: () => '/tmp/kiosk-test-userdata', getAppPath: () => '/app' },
}));
vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));
vi.mock('node:fs', () => ({ existsSync: () => true, mkdirSync: () => undefined }));
vi.mock('node:child_process', () => ({ spawn: (...a: unknown[]) => spawn(...a) }));
vi.mock('@main/core/paymentAgentProbe', () => ({ probePaymentAgent: () => probe() }));

class FakeChild extends EventEmitter {
  pid = 4321;
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  kill = vi.fn();
}

const { PaymentAgentManager } = await import('@main/core/PaymentAgentManager');
const START = { terminalId: '0000000001', centralBaseUrl: 'https://api.example.test' };

describe('PaymentAgentManager', () => {
  let child: FakeChild;
  beforeEach(() => {
    vi.useFakeTimers();
    probe.mockReset();
    spawn.mockReset();
    child = new FakeChild();
    spawn.mockReturnValue(child);
  });
  afterEach(() => vi.useRealTimers());

  it('spawns with the PC terminal id and central base when the port is free', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.runOnlyPendingTimersAsync();
    expect(spawn).toHaveBeenCalledTimes(1);
    const env = spawn.mock.calls[0]![2].env as Record<string, string>;
    expect(env['TL3800_TERMINAL_ID']).toBe('0000000001');
    expect(env['ELECTRON_RUN_AS_NODE']).toBe('1');
    expect(env['HTTP_HOST']).toBe('127.0.0.1');
    if (!process.env['PAYMENT_CENTRAL_BASE_URL']) {
      expect(env['CENTRAL_BASE_URL']).toBe('https://api.example.test');
    }
    expect(m.status()).toMatchObject({ active: true, running: true, portHeldBy: null });
    m.stop();
  });

  it('never spawns while the separate payment program holds the port, takes over once free', async () => {
    probe.mockResolvedValue({ state: 'ok', outboxPending: 0, deadLettered: 0 });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(0);
    expect(spawn).not.toHaveBeenCalled();
    expect(m.status().portHeldBy).toBe('payment-agent');

    await vi.advanceTimersByTimeAsync(90_000);
    expect(spawn).not.toHaveBeenCalled();

    probe.mockResolvedValue({ state: 'down' });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(spawn).toHaveBeenCalledTimes(1);
    expect(m.status().portHeldBy).toBeNull();
    m.stop();
  });

  it('does not spawn while another program holds the port', async () => {
    probe.mockResolvedValue({ state: 'foreign', detail: 'HTTP 404' });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(spawn).not.toHaveBeenCalled();
    expect(m.status().portHeldBy).toBe('other');
    m.stop();
  });

  it('respawns after an exit, counts it, and keeps the agent error line', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(0);
    child.stderr.emit('data', Buffer.from('boot\nError: config validation failed: TL3800_PORT\n'));
    const next = new FakeChild();
    spawn.mockReturnValue(next);
    child.emit('exit', 1);
    expect(m.status()).toMatchObject({ running: false, restarts: 1 });
    expect(m.status().lastError).toBe('Error: config validation failed: TL3800_PORT');
    await vi.advanceTimersByTimeAsync(2_000);
    expect(spawn).toHaveBeenCalledTimes(2);
    m.stop();
  });

  it('stop kills the child and cancels pending restarts', async () => {
    probe.mockResolvedValue({ state: 'ok', outboxPending: 0, deadLettered: 0 });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(0);
    m.stop();
    probe.mockResolvedValue({ state: 'down' });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(spawn).not.toHaveBeenCalled();
    expect(m.status().active).toBe(false);
  });

  it('a plan that said no is reported, not started', () => {
    const m = new PaymentAgentManager();
    m.skip('no-terminal-id');
    expect(m.status()).toMatchObject({
      active: false,
      skipReason: 'no-terminal-id',
      running: false,
    });
    expect(spawn).not.toHaveBeenCalled();
  });
});
