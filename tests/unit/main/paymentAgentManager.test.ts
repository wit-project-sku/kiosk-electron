import { EventEmitter } from 'node:events';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const probe = vi.fn();
const spawn = vi.fn();
const execFile = vi.fn();
const files = new Map<string, string>();
const electronApp = { isPackaged: false, getPath: () => '/ud', getAppPath: () => '/app' };
const logs = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };

vi.mock('electron', () => ({ app: electronApp }));
vi.mock('@main/core/logger', () => ({ createLogger: () => logs }));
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

/** A pid that is never a live process, so stop() sees it gone and does not wait. */
const DEAD_PID = 2147483644;

class FakeChild extends EventEmitter {
  constructor(public pid = DEAD_PID) {
    super();
  }
  exitCode: number | null = null;
  connected = true;
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  send = vi.fn();
  kill = vi.fn(() => {
    this.exitCode = 1;
    queueMicrotask(() => this.emit('exit', null));
    return true;
  });
}

type ExecCb = (err: Error | null, stdout: string) => void;
const { PaymentAgentManager } = await import('@main/core/PaymentAgentManager');
const TERMINAL = () => ({ terminalId: '0000000001' });
const OPTS = { centralBaseUrl: 'https://api.example.test' };
const PID_FILE = join('/ud', 'payment-agent', 'agent.pid'); // OS separators (CI is Windows)
const OK = { state: 'ok', outboxPending: 0, deadLettered: 0 } as const;

describe('PaymentAgentManager', () => {
  let child: FakeChild;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('PAYMENT_CENTRAL_BASE_URL', '');
    vi.stubEnv('PAYMENT_TL3800_TERMINAL_ID', 'FLEET-WIDE-ENV-ID');
    electronApp.isPackaged = false;
    probe.mockReset();
    spawn.mockReset();
    execFile.mockReset();
    vi.clearAllMocks();
    files.clear();
    child = new FakeChild();
    spawn.mockReturnValue(child);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('spawns with the terminal id, central base and IPC when the port is free', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(0);
    expect(spawn).toHaveBeenCalledTimes(1);
    const opts = spawn.mock.calls[0]![2] as { env: Record<string, string>; stdio: string[] };
    expect(opts.env['TL3800_TERMINAL_ID']).toBe('0000000001');
    expect(opts.env['CENTRAL_BASE_URL']).toBe('https://api.example.test');
    expect(opts.env['ELECTRON_RUN_AS_NODE']).toBe('1');
    expect(opts.env['KIOSK_EMBEDDED']).toBe('1');
    expect(opts.env['HTTP_HOST']).toBe('127.0.0.1');
    expect(opts.stdio).toContain('ipc');
    expect(files.get(PID_FILE)).toBe(String(DEAD_PID));
    expect(m.status()).toMatchObject({ active: true, running: true, portHeldBy: null });
    m.stop();
    expect(files.has(PID_FILE)).toBe(false);
  });

  it('passes the per-machine COM port / baud over the shared .env', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(() => ({ terminalId: 'T-W008', port: 'COM3', baudRate: '115200' }));
    await vi.advanceTimersByTimeAsync(0);
    const env = spawn.mock.calls[0]![2].env as Record<string, string>;
    expect(env['TL3800_TERMINAL_ID']).toBe('T-W008');
    expect(env['TL3800_PORT']).toBe('COM3');
    expect(env['TL3800_BAUD_RATE']).toBe('115200');
    m.stop();
  });

  it('packaged: waits (no spawn) without a per-machine terminal id, ignoring the shared .env one', async () => {
    electronApp.isPackaged = true;
    probe.mockResolvedValue({ state: 'down' });
    const provisioned: { id?: string } = {};
    const m = new PaymentAgentManager();
    m.start(() => ({ terminalId: provisioned.id }));
    await vi.advanceTimersByTimeAsync(0);
    expect(spawn).not.toHaveBeenCalled();
    expect(String(logs.error.mock.calls[0]?.[0])).toContain('no card-terminal ID');
    expect(m.status()).toMatchObject({ active: true, skipReason: 'no-terminal-id' });

    provisioned.id = 'T-NEW'; // provisioned while the app runs
    await vi.advanceTimersByTimeAsync(60_000);
    expect(spawn).toHaveBeenCalledTimes(1);
    expect(m.status().skipReason).toBeNull();
    m.stop();
  });

  it('dev: falls back to the .env terminal id', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(() => ({}));
    await vi.advanceTimersByTimeAsync(0);
    expect(spawn.mock.calls[0]![2].env['TL3800_TERMINAL_ID']).toBe('FLEET-WIDE-ENV-ID');
    m.stop();
  });

  it('stands by while the pm2 payment agent holds the port, takes over once free', async () => {
    probe.mockResolvedValue(OK);
    const m = new PaymentAgentManager();
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(0);
    expect(spawn).not.toHaveBeenCalled();
    expect(m.status().portHeldBy).toBe('payment-agent');
    expect(String(logs.warn.mock.calls[0]?.[0])).toContain('standing by');

    await vi.advanceTimersByTimeAsync(120_000);
    expect(spawn).not.toHaveBeenCalled();

    probe.mockResolvedValue({ state: 'down' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(spawn).toHaveBeenCalledTimes(1);
    expect(m.status().portHeldBy).toBeNull();
    m.stop();
  });

  it('a holder that accepts but never answers counts as holding the port (no spawn loop)', async () => {
    probe.mockResolvedValue({ state: 'hung' });
    const m = new PaymentAgentManager();
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(spawn).not.toHaveBeenCalled();
    expect(m.status().portHeldBy).toBe('unresponsive');
    m.stop();
  });

  it('does not spawn while another program holds the port', async () => {
    probe.mockResolvedValue({ state: 'foreign', detail: 'HTTP 404' });
    const m = new PaymentAgentManager();
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(spawn).not.toHaveBeenCalled();
    expect(m.status().portHeldBy).toBe('other');
    m.stop();
  });

  it('respawns after an exit, counts it, and keeps only a real error line', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(0);
    child.stdout.emit(
      'data',
      Buffer.from('{"level":"info","message":"outbox worker: 0 failed jobs"}\n'),
    );
    expect(m.status().lastError).toBeNull();
    child.stderr.emit('data', Buffer.from('boot\nError: listen EADDRINUSE 127.0.0.1:8080\n'));
    const next = new FakeChild();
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
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(0);
    expect(spawn).toHaveBeenCalledTimes(1);

    probe.mockResolvedValue(OK);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(child.kill).not.toHaveBeenCalled();

    probe.mockResolvedValue({ state: 'hung' });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(child.kill).not.toHaveBeenCalled(); // two misses
    const next = new FakeChild();
    spawn.mockReturnValue(next);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(child.kill).toHaveBeenCalledTimes(1);
    expect(m.status().lastError).toContain('강제 재시작');

    probe.mockResolvedValue({ state: 'down' }); // port released
    await vi.advanceTimersByTimeAsync(2_000);
    expect(spawn).toHaveBeenCalledTimes(2);
    m.stop();
  });

  it('watchdog never kills the agent during a card transaction', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(0);
    child.emit('message', { type: 'terminal-busy', busy: true });
    probe.mockResolvedValue({ state: 'hung' });
    await vi.advanceTimersByTimeAsync(4 * 60_000);
    expect(child.kill).not.toHaveBeenCalled();
    m.stop();
  });

  it('tracks terminal-busy from the agent and clears it when the agent exits', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(0);
    expect(m.isBusy()).toBe(false);
    child.emit('message', { type: 'terminal-busy', busy: true });
    expect(m.isBusy()).toBe(true);
    child.emit('message', { type: 'terminal-busy', busy: false });
    expect(m.isBusy()).toBe(false);
    child.emit('message', { type: 'terminal-busy', busy: true });
    m.stop();
    child.emit('exit', 0);
    expect(m.isBusy()).toBe(false);
  });

  it('stop() asks the agent to shut down over IPC first', async () => {
    probe.mockResolvedValue({ state: 'down' });
    const m = new PaymentAgentManager();
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(0);
    m.stop(); // DEAD_PID is not a live process, so stop() sees it gone and skips the kill
    expect(child.send).toHaveBeenCalledWith('shutdown');
    expect(child.kill).not.toHaveBeenCalled();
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
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(killSpy).toHaveBeenCalledWith(7777, 0);
    expect(killSpy).toHaveBeenCalledWith(7777);
    expect(spawn).toHaveBeenCalledTimes(1);
    child.exitCode = 0; // process.kill is mocked: let stop() skip its wait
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
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(killSpy).toHaveBeenCalledWith(7777, 0);
    expect(killSpy).not.toHaveBeenCalledWith(7777);
    expect(files.get(PID_FILE)).toBe(String(DEAD_PID)); // replaced by the new child's pid
    child.exitCode = 0;
    m.stop();
  });

  it('stop during an in-flight port check never spawns', async () => {
    let answer!: (v: unknown) => void;
    probe.mockReturnValue(new Promise((r) => (answer = r)));
    const m = new PaymentAgentManager();
    m.start(TERMINAL, OPTS);
    await vi.advanceTimersByTimeAsync(0);
    m.stop();
    answer({ state: 'down' });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(spawn).not.toHaveBeenCalled();
    expect(m.status().active).toBe(false);
  });

  it('a plan that said no is reported, not started', () => {
    const m = new PaymentAgentManager();
    m.skip('office-pc');
    expect(m.status()).toMatchObject({ active: false, skipReason: 'office-pc', running: false });
    expect(spawn).not.toHaveBeenCalled();
  });
});
