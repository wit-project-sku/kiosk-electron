/**
 * Supervises the vendored NestJS payment agent as an isolated child process.
 *
 * Why a separate process (not in main): the agent talks to a TL-3800 card
 * terminal over `serialport` and keeps a better-sqlite3 outbox. Running it in
 * its own process means a serial/terminal failure can never crash the kiosk UI
 * — the supervisor just respawns it. It listens on 127.0.0.1:8080; the 위드마켓
 * webview store page calls that loopback API directly (CORS-allowed), so the
 * webview needs no changes whether the agent runs standalone or embedded.
 *
 * It is spawned as a real Node process via Electron's own binary with
 * ELECTRON_RUN_AS_NODE=1 — NOT utilityProcess.fork, whose restricted network
 * stack fails `net.Server.listen` with `UNKNOWN (-4094)`. Running as Electron's
 * Node keeps the native-module ABI (serialport / better-sqlite3) compatible.
 *
 * Lifecycle: started once after `app.whenReady` when resolvePaymentAgentPlan says
 * so (a card-terminal venue switched to `"paymentAgent": "embedded"`, or an office
 * PC with testRigPayment), killed on app quit, and respawned with capped backoff
 * if it exits unexpectedly. Every step is best-effort and swallows errors so
 * payment problems never affect kiosk startup or runtime.
 *
 * Port guard: before every spawn it asks who answers on 8080. If anything does —
 * the separate payment program not yet removed, or another program — it does NOT
 * spawn (two agents on one terminal would fight) and looks again every 30 s, so
 * it takes over only once the port is free. A holder that does not answer in
 * time counts as holding it. status() feeds the PAYMENT self-test.
 *
 * Watchdog: while its child runs it asks /health every minute; three misses in a
 * row (alive but hung) → kill it, and the exit handler respawns it.
 *
 * Orphans: on Windows a crashed main does not take the child with it, and the
 * orphan would hold 8080 outside supervision. The child's pid is kept in
 * userData; on start a still-running process with that pid AND this app's
 * executable name is ended before the port check.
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
/** While another program holds the port, look again this often. */
const PORT_RECHECK_MS = 30_000;
/** Agent output lines that explain a failure (kept for the self-test message):
 *  its JSON logger's error level, a thrown `…Error:` line, or a listen failure. */
const ERROR_LINE = /"level":"error"|^\s*[A-Za-z]*Error\b|EADDRINUSE|EACCES/;
/** The agent printed this once its HTTP server is up. */
const LISTENING_LINE = /HTTP server listening/;
/** Watchdog: ask /health this often while the child runs; kill after this many misses. */
const WATCHDOG_MS = 60_000;
const WATCHDOG_MISSES = 3;

export class PaymentAgentManager {
  private child: ChildProcess | null = null;
  private restartTimer: NodeJS.Timeout | null = null;
  private backoffMs = RESTART_MIN_MS;
  private stopped = true;
  private terminalId = '';
  private skipReason: PaymentAgentSkipReason | null = null;
  private restarts = 0;
  private lastError: string | null = null;
  private portHeldBy: PaymentAgentStatus['portHeldBy'] = null;
  private spawning = false;
  private watchdog: NodeJS.Timeout | null = null;
  private orphanChecked = false;

  /** Record that the plan decided against the embedded agent (for the self-test message). */
  skip(reason: PaymentAgentSkipReason): void {
    this.skipReason = reason;
  }

  status(): PaymentAgentStatus {
    return {
      active: !this.stopped,
      skipReason: this.skipReason,
      running: this.child !== null,
      restarts: this.restarts,
      lastError: this.lastError,
      portHeldBy: this.portHeldBy,
    };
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
      try {
        process.kill(pid, 0);
      } catch {
        return; // not running
      }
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

  /** Environment passed to the agent. Reads PAYMENT_* overrides from the kiosk
   *  env (resources/.env), with sensible loopback defaults. */
  private childEnv(): Record<string, string> {
    const outboxDb = join(app.getPath('userData'), 'payment-agent', 'outbox.sqlite');
    mkdirSync(dirname(outboxDb), { recursive: true });

    // Forced/required values + sensible defaults. NODE_ENV and OUTBOX_DB_PATH
    // are forced (production; userData is writable, the agent's default
    // ./data/ is not under Program Files).
    const env: Record<string, string> = {
      NODE_ENV: 'production',
      OUTBOX_DB_PATH: outboxDb,
      HTTP_HOST: process.env['PAYMENT_HTTP_HOST'] ?? '127.0.0.1',
      HTTP_PORT: process.env['PAYMENT_HTTP_PORT'] ?? '8080',
      // Must include BOTH webview origins (each with no path/trailing slash, or
      // it won't match the Origin header) so the loopback calls aren't
      // CORS-blocked: the 위드마켓 store (https://witmarket.net) AND the 기부
      // donation app — which is hosted on VERCEL (witglobaldonation.vercel.app),
      // NOT netlify. WEB_EMBED_URLS.donation is the source of truth for that host.
      CORS_ORIGINS:
        process.env['PAYMENT_CORS_ORIGINS'] ??
        'https://witmarket.net,https://witglobaldonation.vercel.app,https://witglobaldonation.netlify.app,http://localhost:3000,http://localhost:5173',
      CENTRAL_BASE_URL: process.env['PAYMENT_CENTRAL_BASE_URL'] || this.centralBaseUrl,
      // Per PC (kiosk-config.json paymentTerminalId) — resolvePaymentAgentPlan.
      TL3800_TERMINAL_ID: this.terminalId,
    };

    // Optional pass-throughs: PAYMENT_<NAME> → <NAME>. Only forwarded when set,
    // so the agent's built-in defaults apply otherwise.
    const passthrough = [
      'LOG_LEVEL',
      'CENTRAL_AUTH_TOKEN',
      'CENTRAL_TIMEOUT_MS',
      'TL3800_PORT',
      'TL3800_BAUD_RATE',
      // New in agent v2: baud-rate discovery + a hex/ASCII frame dump used to
      // read a fresh terminal's IDs off the wire during install.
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
    return env;
  }

  private centralBaseUrl = '';

  /**
   * Start supervising the agent. `centralBaseUrl` = the admin-be base it reports
   * payments to (PAYMENT_CENTRAL_BASE_URL in the env wins). No-op if running.
   */
  start(opts: { terminalId: string; centralBaseUrl: string }): void {
    this.terminalId = opts.terminalId;
    this.centralBaseUrl = opts.centralBaseUrl;
    this.skipReason = null;
    this.stopped = false;
    void this.spawnIfPortFree();
  }

  /** Spawn unless something already answers on the payment port. */
  private async spawnIfPortFree(): Promise<void> {
    if (this.stopped || this.child || this.spawning) return;
    this.spawning = true;
    try {
      if (!this.orphanChecked) {
        this.orphanChecked = true;
        await this.killOrphan();
        if (this.stopped || this.child) return;
      }
      const probe = await probePaymentAgent();
      if (this.stopped || this.child) return;
      if (probe.state !== 'down') {
        const holder =
          probe.state === 'ok'
            ? 'payment-agent'
            : probe.state === 'hung'
              ? 'unresponsive'
              : 'other';
        if (this.portHeldBy !== holder) {
          log.warn('Payment port already in use; not spawning the embedded agent', {
            holder,
            detail: probe.state === 'foreign' ? probe.detail : undefined,
          });
        }
        this.portHeldBy = holder;
        this.scheduleRestart(PORT_RECHECK_MS);
        return;
      }
      if (this.portHeldBy) log.info('Payment port is free now; starting the embedded agent');
      this.portHeldBy = null;
      this.spawn();
    } finally {
      this.spawning = false;
    }
  }

  private spawn(): void {
    const entry = this.entryPath();
    if (!existsSync(entry)) {
      log.warn('Payment agent entry not found; skipping', { entry });
      this.lastError = 'payment-agent/dist/main.js 없음';
      return;
    }

    try {
      // Run the agent as a real Node process using Electron's binary
      // (ELECTRON_RUN_AS_NODE strips the Chromium/utility-process layer so
      // net.listen works).
      //
      // cwd MUST be a real on-disk directory. In a PACKAGED build `dirname(entry)`
      // is inside app.asar (a virtual path, not a real folder), so Windows `spawn`
      // fails with ENOENT — the agent never launches and nothing listens on :8080
      // (dev works only because there the dist dir is a real folder). Use userData
      // when packaged: it's real, writable, and has no `.env`, so the agent's
      // NestJS ConfigModule (which reads `.env` from cwd) picks up nothing stray —
      // all its config comes from the env we pass below, not a cwd `.env`.
      const cwd = app.isPackaged ? app.getPath('userData') : dirname(entry);
      const child = spawn(process.execPath, [entry], {
        cwd,
        env: { ...process.env, ...this.childEnv(), ELECTRON_RUN_AS_NODE: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
      this.child = child;
      const startedAt = Date.now();
      log.info('Payment agent starting', { pid: child.pid });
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

      child.on('error', (err) => log.error('Payment agent spawn error', err));

      child.on('exit', (code) => {
        if (this.child !== child) return;
        this.child = null;
        this.stopWatchdog();
        rmSync(this.pidFile(), { force: true });
        if (this.stopped) {
          log.info('Payment agent stopped');
          return;
        }
        // Reset backoff if it had been running stably (not a boot-crash loop).
        if (Date.now() - startedAt > 20_000) this.backoffMs = RESTART_MIN_MS;
        this.restarts++;
        log.warn('Payment agent exited; scheduling restart', { code, backoffMs: this.backoffMs });
        this.scheduleRestart();
      });
    } catch (error) {
      log.error('Failed to spawn payment agent; scheduling restart', error);
      this.lastError = error instanceof Error ? error.message.slice(0, 200) : String(error);
      this.scheduleRestart();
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

  /** Try again later: after `fixedMs`, or on the doubling backoff (2 s → 30 s). */
  private scheduleRestart(fixedMs?: number): void {
    if (this.stopped || this.restartTimer) return;
    const delay = fixedMs ?? this.backoffMs;
    if (fixedMs === undefined) this.backoffMs = Math.min(this.backoffMs * 2, RESTART_MAX_MS);
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      void this.spawnIfPortFree();
    }, delay);
    if (typeof this.restartTimer.unref === 'function') this.restartTimer.unref();
  }

  /** Stop the agent and cancel any pending restart (called on app quit). */
  stop(): void {
    this.stopped = true;
    this.stopWatchdog();
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.child) {
      try {
        this.child.kill();
      } catch {
        /* already gone */
      }
      this.child = null;
      rmSync(this.pidFile(), { force: true });
    }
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
