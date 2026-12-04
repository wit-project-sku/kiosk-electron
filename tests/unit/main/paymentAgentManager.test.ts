import { EventEmitter } from 'node:events';
import { createServer, type Server } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as NodeFs from 'node:fs';

const electronApp = { isPackaged: true, getAppPath: () => 'C:/app', getPath: () => 'C:/userData' };
vi.mock('electron', () => ({ app: electronApp }));

const spawned: Array<{ env: Record<string, string>; child: FakeChild }> = [];
vi.mock('node:child_process', () => ({
  spawn: (_cmd: string, _args: string[], opts: { env: Record<string, string> }) => {
    const child = new FakeChild();
    spawned.push({ env: opts.env, child });
    return child;
  },
}));
vi.mock('node:fs', async (orig) => ({
  ...(await orig<typeof NodeFs>()),
  existsSync: () => true,
  mkdirSync: () => undefined,
}));
const logs = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
vi.mock('@main/core/logger', () => ({ createLogger: () => logs }));

class FakeChild extends EventEmitter {
  pid = 2147483644; // never a live pid
  exitCode: number | null = null;
  connected = true;
  stdout = new EventEmitter();
  stderr = new EventEmitter();
  send = vi.fn();
  kill = vi.fn();
}

const { PaymentAgentManager } = await import('@main/core/PaymentAgentManager');

/** A port with nothing listening: bind, read it, close. */
async function freePort(): Promise<number> {
  const s = createServer();
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  const port = (s.address() as { port: number }).port;
  await new Promise<void>((r) => s.close(() => r()));
  return port;
}

describe('PaymentAgentManager', () => {
  let manager: InstanceType<typeof PaymentAgentManager>;
  let blocker: Server | null = null;

  beforeEach(async () => {
    spawned.length = 0;
    vi.clearAllMocks();
    electronApp.isPackaged = true;
    process.env['PAYMENT_HTTP_HOST'] = '127.0.0.1';
    process.env['PAYMENT_HTTP_PORT'] = String(await freePort());
    process.env['PAYMENT_TL3800_TERMINAL_ID'] = 'FLEET-WIDE-ENV-ID';
    process.env['PAYMENT_CENTRAL_BASE_URL'] = 'https://central.example';
    manager = new PaymentAgentManager();
  });

  afterEach(async () => {
    manager.stop();
    if (blocker) await new Promise<void>((r) => blocker!.close(() => r()));
    blocker = null;
    delete process.env['PAYMENT_TL3800_TERMINAL_ID'];
  });

  it('packaged: does not start without a per-machine terminal ID (ignores the shared .env one)', async () => {
    manager.start(() => ({}));
    await vi.waitFor(() => expect(logs.error).toHaveBeenCalled());
    expect(spawned).toHaveLength(0);
    expect(String(logs.error.mock.calls[0]?.[0])).toContain('no card-terminal ID');
  });

  it('dev: falls back to the .env terminal ID', async () => {
    electronApp.isPackaged = false;
    manager.start(() => ({}));
    await vi.waitFor(() => expect(spawned).toHaveLength(1));
    expect(spawned[0]!.env['TL3800_TERMINAL_ID']).toBe('FLEET-WIDE-ENV-ID');
  });

  it('passes the per-machine terminal ID / COM port and marks the agent embedded', async () => {
    manager.start(() => ({ terminalId: 'T-W008', port: 'COM3', baudRate: '115200' }));
    await vi.waitFor(() => expect(spawned).toHaveLength(1));
    const env = spawned[0]!.env;
    expect(env['TL3800_TERMINAL_ID']).toBe('T-W008');
    expect(env['TL3800_PORT']).toBe('COM3');
    expect(env['TL3800_BAUD_RATE']).toBe('115200');
    expect(env['KIOSK_EMBEDDED']).toBe('1');
    expect(env['ELECTRON_RUN_AS_NODE']).toBe('1');
  });

  it('talks to the TL-3800 at 115200 by default, falling back to 9600', async () => {
    delete process.env['PAYMENT_TL3800_BAUD_RATE'];
    manager.start(() => ({ terminalId: 'T-1' }));
    await vi.waitFor(() => expect(spawned).toHaveLength(1));
    expect(spawned[0]!.env['TL3800_BAUD_RATE']).toBe('115200');
    expect(spawned[0]!.env['TL3800_BAUD_FALLBACKS']).toBe('9600');
    expect(spawned[0]!.env['TL3800_RESP_WAIT_MS']).toBe('25000');
  });

  it('a release .env still saying 9600 gets 115200 as the fallback', async () => {
    process.env['PAYMENT_TL3800_BAUD_RATE'] = '9600';
    try {
      manager.start(() => ({ terminalId: 'T-1' }));
      await vi.waitFor(() => expect(spawned).toHaveLength(1));
      expect(spawned[0]!.env['TL3800_BAUD_RATE']).toBe('9600');
      expect(spawned[0]!.env['TL3800_BAUD_FALLBACKS']).toBe('115200');
    } finally {
      delete process.env['PAYMENT_TL3800_BAUD_RATE'];
    }
  });

  it('stands by instead of spawning while another agent (pm2) holds the port', async () => {
    blocker = createServer();
    await new Promise<void>((r) => blocker!.listen(Number(process.env['PAYMENT_HTTP_PORT']), '127.0.0.1', r));
    manager.start(() => ({ terminalId: 'T-1' }));
    await vi.waitFor(() => expect(logs.warn).toHaveBeenCalled());
    expect(String(logs.warn.mock.calls[0]?.[0])).toContain('standing by');
    expect(spawned).toHaveLength(0);
  });

  it('tracks terminal-busy from the agent and clears it when the agent exits', async () => {
    manager.start(() => ({ terminalId: 'T-1' }));
    await vi.waitFor(() => expect(spawned).toHaveLength(1));
    const { child } = spawned[0]!;
    expect(manager.isBusy()).toBe(false);
    child.emit('message', { type: 'terminal-busy', busy: true });
    expect(manager.isBusy()).toBe(true);
    child.emit('message', { type: 'terminal-busy', busy: false });
    expect(manager.isBusy()).toBe(false);
    child.emit('message', { type: 'terminal-busy', busy: true });
    manager.stop();
    child.emit('exit', 0);
    expect(manager.isBusy()).toBe(false);
  });

  it('stop() asks the agent to shut down over IPC first', async () => {
    manager.start(() => ({ terminalId: 'T-1' }));
    await vi.waitFor(() => expect(spawned).toHaveLength(1));
    const { child } = spawned[0]!;
    // That pid is not a live process here, so stop() sees it gone and skips the kill.
    manager.stop();
    expect(child.send).toHaveBeenCalledWith('shutdown');
  });
});
