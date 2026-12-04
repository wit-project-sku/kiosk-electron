/**
 * Supervises the vendored NestJS payment agent as an isolated child process.
 *
 * Why a separate process (not in main): the agent talks to a TL-3800 card
 * terminal over `serialport` and keeps a better-sqlite3 outbox. Running it in
 * its own process means a serial/terminal failure can never crash the kiosk UI
 * — the supervisor just respawns it. It listens on 127.0.0.1:8080; the 위드마켓
 * / 기부 webviews call that loopback API directly (CORS-allowed), so the sites
 * need no changes whether the agent runs under pm2 or embedded here.
 *
 * It is spawned as a real Node process via Electron's own binary with
 * ELECTRON_RUN_AS_NODE=1 — NOT utilityProcess.fork, whose restricted network
 * stack fails `net.Server.listen` with `UNKNOWN (-4094)`. Running as Electron's
 * Node keeps the native-module ABI (serialport / better-sqlite3) compatible.
 *
 * Terminal ID: per site, from PAYMENT_TERMINAL_IDS (core/paymentTerminals.ts),
 * which a kiosk-config.json `paymentTerminalId` (provision-payment.ps1) can
 * override on one machine. NOT the installer's `.env` — that file is identical
 * on every kiosk, and a shared terminal ID would send every kiosk's payments in
 * under one terminal. A packaged build with no ID does not start the agent; it
 * re-reads the settings every minute, so provisioning needs no app restart.
 *
 * Port guard (coexisting with the old pm2 agent): before every spawn it asks who
 * answers /health on the port (paymentAgentProbe). If anything does — the pm2
 * agent, another program, or a holder that never answers — it does NOT spawn
 * (two agents on one terminal would fight) and stands by, re-checking every
 * minute, so removing pm2 hands over within a minute with no app restart.
 *
 * Watchdog: while its child runs it asks /health every minute; three misses in a
 * row (alive but hung) → kill it, and the exit handler respawns it. Not while a
 * card transaction is in flight.
 *
 * Lifecycle: started once after `app.whenReady` (card-terminal kiosks only),
 * stopped on app quit — gracefully over IPC, then killed — and respawned with
 * capped backoff if it exits unexpectedly. The agent itself exits when the IPC
 * channel drops, so a crashed kiosk app leaves no orphan holding 8080 / COM; as
 * a backstop the child's pid is kept in userData and, on start, a still-running
 * process with that pid AND this app's executable name is ended before the port
 * check. Every step is best-effort and swallows errors so payment problems never
 * affect kiosk startup or runtime. status() feeds the PAYMENT self-test.
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, dirname } from 'node:path';
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { app } from 'electron';
import { createLogger } from './logger';
import type { PaymentAgentSkipReason } from './paymentAgentPlan';
import { probePaymentAgent, type PaymentAgentStatus } from './paymentAgentProbe';

const log = createLogger('payment-agent');

/** Restart backoff: starts at 2s, doubles, capped at 30s. */
const RESTART_MIN_MS = 2_000;
const RESTART_MAX_MS = 30_000;
/** How often a standing-by manager re-checks the port / the terminal settings. */
const STANDBY_RECHECK_MS = 60_000;
/** Longest quit waits for the agent to close SQLite before it is killed. */
const GRACEFUL_STOP_MS = 3_000;
/**
 * A terminal transaction never legitimately runs longer than this (the agent's
 * follow-up window is 3 min). Past it, a stuck "busy" stops blocking updates.
 */
const BUSY_MAX_MS = 5 * 60_000;
/** Agent output lines that explain a failure (kept for the self-test message):
 *  its JSON logger's error level, a thrown `…Error:` line, or a listen failure. */
const ERROR_LINE = /"level":"error"|^\s*[A-Za-z]*Error\b|EADDRINUSE|EACCES/;
/** The agent printed this once its HTTP server is up. */
const LISTENING_LINE = /HTTP server listening/;
/** Watchdog: ask /health this often while the child runs; kill after this many misses. */
const WATCHDOG_MS = 60_000;
const WATCHDOG_MISSES = 3;

/** Per-machine terminal settings — see kioskConfigStore.paymentTerminal(). */
export interface PaymentTerminalSettings {
  terminalId?: string;
  port?: string;
  baudRate?: string;
}

export interface PaymentAgentStartOptions {
  /** Admin-be base the agent reports payments to when PAYMENT_CENTRAL_BASE_URL is empty. */
  centralBaseUrl?: string;
}

export class PaymentAgentManager {
  private child: ChildProcess | null = null;
  private restartTimer: NodeJS.Timeout | null = null;
  private backoffMs = RESTART_MIN_MS;
  private stopped = true;
  private busySince: number | null = null;
  private waitingForTerminalId = false;
  private readTerminal: () => PaymentTerminalSettings = () => ({});
  private terminal: PaymentTerminalSettings = {};
  private centralBaseUrl = '';
  private skipReason: PaymentAgentSkipReason | null = null;
  private restarts = 0;
  private lastError: string | null = null;
  private portHeldBy: PaymentAgentStatus['portHeldBy'] = null;
  private launching = false;
  private watchdog: NodeJS.Timeout | null = null;
  private orphanChecked = false;

  /** Record that this machine does not run the embedded agent (for the self-test message). */
  skip(reason: PaymentAgentSkipReason): void {
    this.skipReason = reason;
  }

  status(): PaymentAgentStatus {
    return {
      active: !this.stopped,
      skipReason: this.waitingForTerminalId ? 'no-terminal-id' : this.skipReason,
      running: this.child !== null,
      restarts: this.restarts,
      lastError: this.lastError,
      portHeldBy: this.portHeldBy,
    };
  }

  /**
   * True while the terminal is mid-transaction (a customer is paying). The
   * auto-updater must not restart the app then. Capped at BUSY_MAX_MS so a
   * lost "done" message can't defer updates forever.
   */
  isBusy(): boolean {
    return this.busySince != null && Date.now() - this.busySince < BUSY_MAX_MS;
  }

  private pidFile(): string {
    return join(app.getPath('userData'), 'payment-agent', 'agent.pid');
  }

  /** End an agent left running by a previous app run that crashed (see header). */
  private async killOrphan(): Promise<void> {
    let pid = 0;
    try {
      pid = Number(readFileSync(this.pidFile(), 'utf8').trim());
    } catch {
      return; // no pid file — nothing left behind
    }
    try {
      if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) return;
      if (!isAlive(pid)) return;
      if (!(await isProcessOfThisExecutable(pid))) return; // pid reused by something else
      log.warn('Ending a payment agent left by a previous run', { pid });
      process.kill(pid);
      await new Promise((r) => setTimeout(r, 1_500)); // let the port go
    } catch (error) {
      log.warn('Could not end the leftover payment agent', error);
    } finally {
      rmSync(this.pidFile(), { force: true });
    }
  }

  /** Absolute path to the vendored agent entry (works in dev and packaged). */
  private entryPath(): string {
    return app.isPackaged
      ? join(app.getAppPath(), 'payment-agent', 'dist', 'main.js')
      : join(process.cwd(), 'payment-agent', 'dist', 'main.js');
  }

  /**
   * The terminal ID to use. Packaged: the per-machine value only. Dev: falls
   * back to `.env` PAYMENT_TL3800_TERMINAL_ID so a developer rig keeps working.
   */
  private terminalId(): string | undefined {
    const own = this.terminal.terminalId?.trim();
    if (own) return own;
    if (app.isPackaged) return undefined;
    return process.env['PAYMENT_TL3800_TERMINAL_ID']?.trim() || undefined;
  }

  /** Environment passed to the agent. Reads PAYMENT_* overrides from the kiosk
   *  env (resources/.env), with sensible loopback defaults. */
  private childEnv(terminalId: string): Record<string, string> {
    const outboxDb = join(app.getPath('userData'), 'payment-agent', 'outbox.sqlite');
    mkdirSync(dirname(outboxDb), { recursive: true });

    // Forced/required values + sensible defaults. NODE_ENV and OUTBOX_DB_PATH
    // are forced (production; userData is writable, the agent's default
    // ./data/ is not under Program Files).
    const env: Record<string, string> = {
      NODE_ENV: 'production',
      OUTBOX_DB_PATH: outboxDb,
      HTTP_HOST: process.env['PAYMENT_HTTP_HOST'] || '127.0.0.1',
      HTTP_PORT: process.env['PAYMENT_HTTP_PORT'] || '8080',
      // Must include BOTH webview origins (each with no path/trailing slash, or
      // it won't match the Origin header) so the loopback calls aren't
      // CORS-blocked: the 위드마켓 store (https://witmarket.net) AND the 기부
      // donation app — which is hosted on VERCEL (witglobaldonation.vercel.app),
      // NOT netlify. WEB_EMBED_URLS.donation is the source of truth for that host.
      CORS_ORIGINS:
        process.env['PAYMENT_CORS_ORIGINS'] ??
        'https://witmarket.net,https://witglobaldonation.vercel.app,https://witglobaldonation.netlify.app,http://localhost:3000,http://localhost:5173',
      CENTRAL_BASE_URL: process.env['PAYMENT_CENTRAL_BASE_URL'] || this.centralBaseUrl,
      TL3800_TERMINAL_ID: terminalId,
      // Tells the agent it has a host: it reports terminal-busy over IPC and
      // exits when the IPC channel drops (see the agent's main.ts / gateway).
      KIOSK_EMBEDDED: '1',
    };

    // Optional pass-throughs: PAYMENT_<NAME> → <NAME>. Only forwarded when set,
    // so the agent's built-in defaults apply otherwise.
    const passthrough = [
      'LOG_LEVEL',
      'CENTRAL_AUTH_TOKEN',
      'CENTRAL_TIMEOUT_MS',
      'TL3800_PORT',
      'TL3800_BAUD_RATE',
      // Agent v2: baud-rate discovery + a hex/ASCII frame dump used to read a
      // fresh terminal's IDs off the wire during install.
      'TL3800_BAUD_FALLBACKS',
      'TL3800_LOG_CONFIG_DISCOVERY',
      'TL3800_DATA_BITS',
      'TL3800_STOP_BITS',
      'TL3800_PARITY',
      'TL3800_ACK_WAIT_MS',
      'TL3800_RESP_WAIT_MS',
      'TL3800_MAX_ACK_RETRY',
      'TL3800_FOLLOWUP_WINDOW_MS',
      'OUTBOX_WORKER_INTERVAL_MS',
      'OUTBOX_MAX_ATTEMPTS',
    ];
    for (const name of passthrough) {
      const v = process.env[`PAYMENT_${name}`];
      if (v != null && v !== '') env[name] = v;
    }
    // Per-machine values win over the shared .env.
    if (this.terminal.port) env['TL3800_PORT'] = this.terminal.port;
    if (this.terminal.baudRate) env['TL3800_BAUD_RATE'] = this.terminal.baudRate;
    return env;
  }

  /**
   * Start supervising the agent. No-op if already running. `readTerminal` is
   * called before every launch attempt, so provisioning a terminal ID while
   * the app runs is picked up within a minute — no restart needed.
   */
  start(readTerminal: () => PaymentTerminalSettings, opts: PaymentAgentStartOptions = {}): void {
    this.readTerminal = readTerminal;
    this.centralBaseUrl = opts.centralBaseUrl ?? '';
    this.skipReason = null;
    this.stopped = false;
    if (this.child) return;
    void this.launch();
  }

  private async launch(): Promise<void> {
    if (this.stopped || this.child || this.launching) return;
    this.launching = true;
    try {
      await this.tryLaunch();
    } finally {
      this.launching = false;
    }
  }

  private async tryLaunch(): Promise<void> {
    const entry = this.entryPath();
    if (!existsSync(entry)) {
      log.warn('Payment agent entry not found; skipping', { entry });
      this.lastError = 'payment-agent/dist/main.js 없음';
      return;
    }
    try {
      this.terminal = this.readTerminal();
    } catch (error) {
      log.warn('Could not read the card-terminal settings', { error: String(error) });
    }
    const terminalId = this.terminalId();
    if (!terminalId) {
      // Not a crash-loop: without its terminal ID the agent cannot take a
      // payment, and guessing one (the shared .env) would bill the wrong site.
      if (!this.waitingForTerminalId) {
        log.error(
          'Payment agent NOT started: no card-terminal ID for this kiosk. Add it to ' +
            'PAYMENT_TERMINAL_IDS (src/main/core/paymentTerminals.ts), or for this machine ' +
            'only run provision-payment.ps1 -TerminalId <ID> (app resources folder).',
        );
      }
      this.waitingForTerminalId = true;
      this.schedule(STANDBY_RECHECK_MS);
      return;
    }
    this.waitingForTerminalId = false;
    if (!process.env['PAYMENT_CENTRAL_BASE_URL'] && !this.centralBaseUrl) {
      log.warn(
        'PAYMENT_CENTRAL_BASE_URL not set; the agent will fail validation. Configure resources/.env.',
      );
    }

    if (!this.orphanChecked) {
      this.orphanChecked = true;
      await this.killOrphan();
      if (this.stopped || this.child) return;
    }

    const probe = await probePaymentAgent();
    if (this.stopped || this.child) return;
    if (probe.state !== 'down') {
      const holder =
        probe.state === 'ok' ? 'payment-agent' : probe.state === 'hung' ? 'unresponsive' : 'other';
      if (this.portHeldBy !== holder) {
        log.warn(
          'Payment port already taken (the old pm2 payment agent?). Embedded agent standing by; ' +
            'it takes over once the port is free (pm2 delete <app> && pm2 save).',
          { holder, detail: probe.state === 'foreign' ? probe.detail : undefined },
        );
      }
      this.portHeldBy = holder;
      this.schedule(STANDBY_RECHECK_MS);
      return;
    }
    if (this.portHeldBy) log.info('Payment port is free now; embedded agent taking over');
    this.portHeldBy = null;
    this.spawnAgent(entry, terminalId);
  }

  private spawnAgent(entry: string, terminalId: string): void {
    try {
      // cwd MUST be a real on-disk directory. In a PACKAGED build `dirname(entry)`
      // is inside app.asar (a virtual path, not a real folder), so Windows `spawn`
      // fails with ENOENT. userData is real, writable, and has no `.env`, so the
      // agent's ConfigModule (which reads `.env` from cwd) picks up nothing stray.
      const cwd = app.isPackaged ? app.getPath('userData') : dirname(entry);
      const child = spawn(process.execPath, [entry], {
        cwd,
        env: { ...process.env, ...this.childEnv(terminalId), ELECTRON_RUN_AS_NODE: '1' },
        // 'ipc' = graceful shutdown message + terminal-busy reports, and lets the
        // agent notice (and follow) the app going away.
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
        windowsHide: true,
      });
      this.child = child;
      const startedAt = Date.now();
      log.info('Payment agent starting', {
        pid: child.pid,
        terminalId,
        port: this.terminal.port ?? process.env['PAYMENT_TL3800_PORT'] ?? '(auto)',
      });
      if (child.pid) {
        try {
          writeFileSync(this.pidFile(), String(child.pid));
        } catch {
          /* best-effort: only used to end an orphan after a crash */
        }
      }
      this.startWatchdog(child);

      const remember = (text: string): void => {
        if (LISTENING_LINE.test(text)) this.lastError = null;
        const line = text.split(/\r?\n/).find((l) => ERROR_LINE.test(l));
        if (line) this.lastError = line.trim().slice(0, 200);
      };
      child.stdout?.on('data', (b: Buffer) => {
        const text = b.toString().trimEnd();
        log.info(text);
        remember(text);
      });
      child.stderr?.on('data', (b: Buffer) => {
        const text = b.toString().trimEnd();
        log.warn(text);
        remember(text);
      });
      child.on('message', (msg: unknown) => {
        if (
          msg &&
          typeof msg === 'object' &&
          (msg as { type?: unknown }).type === 'terminal-busy'
        ) {
          this.busySince = (msg as { busy?: unknown }).busy === true ? Date.now() : null;
        }
      });
      child.on('error', (err) => log.error('Payment agent spawn error', err));

      child.on('exit', (code) => {
        if (this.child !== child) {
          this.busySince = null;
          return;
        }
        this.child = null;
        this.busySince = null;
        this.stopWatchdog();
        rmSync(this.pidFile(), { force: true });
        if (this.stopped) {
          log.info('Payment agent stopped', { code });
          return;
        }
        // Reset backoff if it had been running stably (not a boot-crash loop).
        if (Date.now() - startedAt > 20_000) this.backoffMs = RESTART_MIN_MS;
        this.restarts++;
        log.warn('Payment agent exited; scheduling restart', { code, backoffMs: this.backoffMs });
        this.schedule(this.nextBackoff());
      });
    } catch (error) {
      log.error('Failed to spawn payment agent; scheduling restart', error);
      this.lastError = error instanceof Error ? error.message.slice(0, 200) : String(error);
      this.schedule(this.nextBackoff());
    }
  }

  /** Kill a child that is alive but stopped answering /health; the exit handler respawns. */
  private startWatchdog(child: ChildProcess): void {
    this.stopWatchdog();
    let misses = 0;
    const timer = setInterval(() => {
      void probePaymentAgent().then((probe) => {
        if (this.child !== child) return;
        if (probe.state === 'ok') {
          misses = 0;
          this.lastError = null;
          return;
        }
        // Never kill the agent in the middle of a customer's card transaction.
        if (this.isBusy()) return;
        misses++;
        log.warn('Payment agent health check missed', { state: probe.state, misses });
        if (misses >= WATCHDOG_MISSES) {
          this.lastError = `/health ${WATCHDOG_MISSES}회 연속 무응답 — 강제 재시작`;
          log.error('Payment agent unresponsive; killing it for a restart', { pid: child.pid });
          try {
            child.kill();
          } catch {
            /* already gone */
          }
        }
      });
    }, WATCHDOG_MS);
    timer.unref?.();
    this.watchdog = timer;
  }

  private stopWatchdog(): void {
    if (this.watchdog) clearInterval(this.watchdog);
    this.watchdog = null;
  }

  private nextBackoff(): number {
    const delay = this.backoffMs;
    this.backoffMs = Math.min(this.backoffMs * 2, RESTART_MAX_MS);
    return delay;
  }

  private schedule(delayMs: number): void {
    if (this.stopped || this.restartTimer) return;
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      void this.launch();
    }, delayMs);
    if (typeof this.restartTimer.unref === 'function') this.restartTimer.unref();
  }

  /**
   * Stop the agent and cancel any pending restart (called on app quit).
   *
   * Synchronous on purpose — `before-quit` does not wait for promises. Asks the
   * agent to shut down over IPC (it closes HTTP + the SQLite outbox), waits up
   * to GRACEFUL_STOP_MS for it to go, and only then kills it. On Windows a bare
   * kill() is TerminateProcess: no cleanup at all.
   */
  stop(): void {
    this.stopped = true;
    this.stopWatchdog();
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    const child = this.child;
    this.child = null;
    if (!child) return;
    rmSync(this.pidFile(), { force: true });
    if (child.exitCode != null || child.pid == null) return;

    const pid = child.pid;
    try {
      if (child.connected) child.send('shutdown');
    } catch {
      /* channel already closed */
    }
    const deadline = Date.now() + GRACEFUL_STOP_MS;
    const tick = new Int32Array(new SharedArrayBuffer(4));
    while (Date.now() < deadline && isAlive(pid)) Atomics.wait(tick, 0, 0, 50);
    if (isAlive(pid)) {
      log.warn('Payment agent did not stop in time; killing it', { pid });
      try {
        child.kill();
      } catch {
        /* already gone */
      }
    }
  }
}

/** process.kill(pid, 0) probes without signalling; throws once the pid is gone. */
function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** True when `pid` runs this app's executable (Kiosk.exe / Electron) — guards pid reuse. */
function isProcessOfThisExecutable(pid: number): Promise<boolean> {
  const exe = basename(process.execPath).toLowerCase();
  return new Promise((resolve) => {
    const [cmd, args] =
      process.platform === 'win32'
        ? ['tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH']]
        : ['ps', ['-p', String(pid), '-o', 'comm=']];
    execFile(cmd, args, { timeout: 5_000, windowsHide: true }, (err, stdout) => {
      if (err) return resolve(false);
      resolve(stdout.toLowerCase().includes(exe.replace(/\.exe$/, '')));
    });
  });
}

/** The one supervisor (main process) — index.ts starts it, the self-test reads it. */
export const paymentAgentManager = new PaymentAgentManager();
