/**
 * "Running but broken" — what the kiosk screen looks like, sampled every minute
 * and sent on the 5-minute update-command poll (HealthReporter.signalHeaders).
 *
 * The server only knew "no signal" (app off). A kiosk with the app up can still
 * be useless to a visitor: the customer-display window died, two kiosk apps
 * fight over the screen, Chrome or a Windows dialog sits on top, or the screen
 * froze. Each of those is measured here; the server judges and alerts (admin-be
 * V233, KioskIssueJudge).
 *
 * Also: a BETA build quits as soon as it sees the production app running on the
 * same PC (user decision 2026-11-30) — both are "always on top" and keep taking
 * the screen from each other.
 *
 * Process and foreground checks need Windows (one PowerShell probe a minute);
 * elsewhere those values are simply not reported.
 */
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { app, screen, type BrowserWindow } from 'electron';
import { createLogger } from './logger';
import { isBetaBuild } from './appIdentity';
import { e2eForcesDisplayWindow } from './e2e';
import {
  countApps,
  expectsDualDisplay,
  foreignForeground,
  parseProbe,
  productionRunning,
  PROBE_SCRIPT,
  type ScreenSnapshot,
} from './screenState';

const exec = promisify(execFile);
const log = createLogger('screen-state');

/**
 * Every two minutes: the poll reports every five, and the server's 'covered' rule is
 * three minutes — one PowerShell (C# compile + WMI query) a minute would cost more.
 */
const SAMPLE_MS = 2 * 60_000;
const FIRST_SAMPLE_MS = 20_000;
const PROBE_TIMEOUT_MS = 20_000;

/** The windows the monitor can see (WindowManager). */
export interface KioskWindows {
  mainWindow(): BrowserWindow | null;
  displayWindow(): BrowserWindow | null;
}

export class ScreenStateMonitor {
  private readonly file = join(app.getPath('userData'), 'health', 'screen-state.json');
  private timer: NodeJS.Timeout | null = null;
  private windows: KioskWindows | null = null;
  private lastDualAt: number | null = null;
  private appInstances: number | null = null;
  private foreground: string | null = null;
  private foreignSince: number | null = null;
  private probing = false;
  /** The last probe succeeded — the foreground and app-count values mean something. */
  private probed = false;
  /** webContents id → since when it has been unresponsive or dead. */
  private readonly staleSince = new Map<number, number>();
  private readonly encodedProbe = Buffer.from(PROBE_SCRIPT, 'utf16le').toString('base64');

  start(windows: KioskWindows): void {
    if (this.timer) return;
    this.windows = windows;
    this.lastDualAt = this.readLastDualAt();
    const first = setTimeout(() => void this.sample(), FIRST_SAMPLE_MS);
    first.unref?.();
    this.timer = setInterval(() => void this.sample(), SAMPLE_MS);
    this.timer.unref?.();
  }

  /**
   * Watch a kiosk window for a frozen or dead screen. 'unresponsive' is Chromium's
   * own hang detector; a gone renderer leaves a blank window until it reloads.
   */
  trackWindow(win: BrowserWindow): void {
    const wc = win.webContents;
    const id = wc.id;
    const mark = (): void => {
      if (!this.staleSince.has(id)) this.staleSince.set(id, Date.now());
    };
    const clear = (): void => {
      this.staleSince.delete(id);
    };
    win.on('unresponsive', mark);
    win.on('responsive', clear);
    wc.on('render-process-gone', mark);
    wc.on('did-finish-load', clear);
    win.once('closed', clear);
  }

  snapshot(now = Date.now()): ScreenSnapshot {
    const displays = screen.getAllDisplays().length;
    if (displays >= 2) this.rememberDual(now);
    const dual = expectsDualDisplay(displays, this.lastDualAt, now) || e2eForcesDisplayWindow();
    const alive = (w: BrowserWindow | null | undefined): boolean =>
      !!w && !w.isDestroyed() && !w.webContents.isDestroyed() && !w.webContents.isCrashed();
    const windowsOpen =
      (alive(this.windows?.mainWindow()) ? 1 : 0) + (alive(this.windows?.displayWindow()) ? 1 : 0);
    let staleFrom: number | null = null;
    for (const since of this.staleSince.values())
      staleFrom = staleFrom === null ? since : Math.min(staleFrom, since);
    return {
      windowsOpen,
      windowsExpected: dual ? 2 : 1,
      displays,
      appInstances: this.appInstances,
      foreground: this.foreground,
      // Unknown until a probe succeeded (off-Windows, or the probe keeps failing).
      foregroundSec: !this.probed
        ? null
        : this.foreignSince === null
          ? 0
          : (now - this.foreignSince) / 1000,
      rendererStaleSec: staleFrom === null ? 0 : (now - staleFrom) / 1000,
    };
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private async sample(): Promise<void> {
    // Record the monitor count even off-Windows (dual-display memory).
    this.snapshot();
    if (process.platform !== 'win32' || !app.isPackaged || this.probing) return;
    this.probing = true;
    try {
      const { stdout } = await exec(
        'powershell',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-EncodedCommand',
          this.encodedProbe,
        ],
        { timeout: PROBE_TIMEOUT_MS, windowsHide: true },
      );
      const probe = parseProbe(stdout);
      if (!probe) {
        log.warn('Screen probe output unreadable');
        this.forgetProbe();
        return;
      }
      if (isBetaBuild() && productionRunning(probe.procs)) {
        log.warn('Production kiosk app is running on this PC — beta quits (kiosk singleton rule)');
        app.quit();
        return;
      }
      this.appInstances = countApps(probe.procs) || null;
      const ownPids = new Set(app.getAppMetrics().map((m) => m.pid));
      const foreign = foreignForeground(probe, ownPids);
      const now = Date.now();
      if (foreign) {
        if (this.foreground !== foreign)
          log.warn('Another program is in front of the kiosk', { foreground: foreign });
        this.foreignSince ??= now;
      } else {
        this.foreignSince = null;
      }
      this.foreground = foreign;
      this.probed = true;
    } catch (e) {
      log.warn('Screen probe failed', { error: String(e) });
      this.forgetProbe();
    } finally {
      this.probing = false;
    }
  }

  /** A failed probe must not keep reporting the last foreground program (its seconds would keep growing). */
  private forgetProbe(): void {
    this.probed = false;
    this.appInstances = null;
    this.foreground = null;
    this.foreignSince = null;
  }

  private rememberDual(now: number): void {
    // Write at most once an hour — enough for a 7-day memory.
    if (this.lastDualAt !== null && now - this.lastDualAt < 60 * 60_000) return;
    this.lastDualAt = now;
    try {
      mkdirSync(join(this.file, '..'), { recursive: true });
      writeFileSync(this.file, JSON.stringify({ lastDualAt: now }));
    } catch (e) {
      log.warn('Could not write screen state', { error: String(e) });
    }
  }

  private readLastDualAt(): number | null {
    try {
      const raw = JSON.parse(readFileSync(this.file, 'utf8')) as { lastDualAt?: unknown };
      return typeof raw.lastDualAt === 'number' ? raw.lastDualAt : null;
    } catch {
      return null;
    }
  }
}
