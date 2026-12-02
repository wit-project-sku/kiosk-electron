import { EventEmitter } from 'node:events';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const probe = vi.fn();
const spawn = vi.fn();
const execFile = vi.fn();
const files = new Map<string, string>();

vi.mock('electron', () => ({
  app: { isPackaged: false, getPath: () => '/ud', getAppPath: () => '/app' },
}));
vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));
vi.mock('node:fs', () => ({
  existsSync: () => true,
  mkdirSync: () => undefined,
  readFileSync: (p: string) => {
    if (!files.has(p)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    return files.get(p);
  },
  writeFileSync: (p: string, v: string) => void files.set(p, v),
  rmSync: (p: string) => void files.delete(p),
}));
vi.mock('node:child_process', () => ({
  spawn: (...a: unknown[]) => spawn(...a),
  execFile: (...a: unknown[]) => execFile(...a),
}));
vi.mock('@main/core/paymentAgentProbe', () => ({ probePaymentAgent: () => probe() }));

class FakeChild extends EventEmitter {
  constructor(public pid = 4321) {
    super();
  }
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  kill = vi.fn(() => {
    queueMicrotask(() => this.emit('exit', null));
    return true;
  });
}

type ExecCb = (err: Error | null, stdout: string) => void;
const { PaymentAgentManager } = await import('@main/core/PaymentAgentManager');
const START = { terminalId: '0000000001', centralBaseUrl: 'https://api.example.test' };
const PID_FILE = join('/ud', 'payment-agent', 'agent.pid'); // OS separators (CI is Windows)
const OK = { state: 'ok', outboxPending: 0, deadLettered: 0 } as const;

describe('PaymentAgentManager', () => {
  let child: FakeChild;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('PAYMENT_CENTRAL_BASE_URL', '');
    probe.mockReset();
    spawn.mockReset();
    execFile.mockReset();
    files.clear();
    child = new FakeChild();
    spawn.mockReturnValue(child);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('spawns with the PC terminal id and central base when the port is free', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(0);
    expect(spawn).toHaveBeenCalledTimes(1);
    const env = spawn.mock.calls[0]![2].env as Record<string, string>;
    expect(env['TL3800_TERMINAL_ID']).toBe('0000000001');
    expect(env['CENTRAL_BASE_URL']).toBe('https://api.example.test');
    expect(env['ELECTRON_RUN_AS_NODE']).toBe('1');
    expect(env['HTTP_HOST']).toBe('127.0.0.1');
    expect(files.get(PID_FILE)).toBe('4321');
    expect(m.status()).toMatchObject({ active: true, running: true, portHeldBy: null });
    m.stop();
    expect(files.has(PID_FILE)).toBe(false);
  });

  it('never spawns while the separate payment program holds the port, takes over once free', async () => {
    probe.mockResolvedValue(OK);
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

  it('a holder that accepts but never answers counts as holding the port (no spawn loop)', async () => {
    probe.mockResolvedValue({ state: 'hung' });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(spawn).not.toHaveBeenCalled();
    expect(m.status().portHeldBy).toBe('unresponsive');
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

  it('respawns after an exit, counts it, and keeps only a real error line', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(0);
    child.stdout.emit(
      'data',
      Buffer.from('{"level":"info","message":"outbox worker: 0 failed jobs"}\n'),
    );
    expect(m.status().lastError).toBeNull();
    child.stderr.emit('data', Buffer.from('boot\nError: listen EADDRINUSE 127.0.0.1:8080\n'));
    const next = new FakeChild(5555);
    spawn.mockReturnValue(next);
    child.emit('exit', 1);
    expect(m.status()).toMatchObject({ running: false, restarts: 1 });
    expect(m.status().lastError).toBe('Error: listen EADDRINUSE 127.0.0.1:8080');
    await vi.advanceTimersByTimeAsync(2_000);
    expect(spawn).toHaveBeenCalledTimes(2);
    next.stdout.emit(
      'data',
      Buffer.from('{"level":"info","message":"HTTP server listening on http://127.0.0.1:8080"}'),
    );
    expect(m.status().lastError).toBeNull();
    m.stop();
  });

  it('watchdog: a child alive but not answering is killed after 3 misses and respawned', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(0);
    expect(spawn).toHaveBeenCalledTimes(1);

    probe.mockResolvedValue(OK);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(child.kill).not.toHaveBeenCalled();

    probe.mockResolvedValue({ state: 'hung' });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(child.kill).not.toHaveBeenCalled(); // two misses
    const next = new FakeChild(5555);
    spawn.mockReturnValue(next);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(child.kill).toHaveBeenCalledTimes(1);
    expect(m.status().lastError).toContain('강제 재시작');

    probe.mockResolvedValue({ state: 'down' }); // port released
    await vi.advanceTimersByTimeAsync(2_000);
    expect(spawn).toHaveBeenCalledTimes(2);
    m.stop();
  });

  it('ends an agent orphaned by a crashed previous run (pid file + same executable)', async () => {
    files.set(PID_FILE, '7777');
    const killSpy = vi.spyOn(process, 'kill').mockImplementation(() => true);
    const exe = process.execPath.split(/[\\/]/).pop();
    execFile.mockImplementation((_c: string, _a: string[], _o: unknown, cb: ExecCb) =>
      cb(null, `"${exe}","7777"\n`),
    );
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(killSpy).toHaveBeenCalledWith(7777, 0);
    expect(killSpy).toHaveBeenCalledWith(7777);
    expect(spawn).toHaveBeenCalledTimes(1);
    m.stop();
  });

  it('leaves a pid that now belongs to another program alone', async () => {
    files.set(PID_FILE, '7777');
    const killSpy = vi.spyOn(process, 'kill').mockImplementation(() => true);
    execFile.mockImplementation((_c: string, _a: string[], _o: unknown, cb: ExecCb) =>
      cb(null, '"notepad.exe","7777"\n'),
    );
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(killSpy).toHaveBeenCalledWith(7777, 0);
    expect(killSpy).not.toHaveBeenCalledWith(7777);
    expect(files.get(PID_FILE)).toBe('4321'); // replaced by the new child's pid
    m.stop();
  });

  it('stop during an in-flight port check never spawns', async () => {
    let answer!: (v: unknown) => void;
    probe.mockReturnValue(new Promise((r) => (answer = r)));
    const m = new PaymentAgentManager();
    m.start(START);
    await vi.advanceTimersByTimeAsync(0);
    m.stop();
    answer({ state: 'down' });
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
