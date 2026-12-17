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
import { e2eBlocksDisplayWindow, e2eForcesDisplayWindow } from './e2e';
import { maintenancePaused } from '../windows/maintenance';
import {
  PROBLEM_CONFIRM_MS,
  allKnown,
  countApps,
  expectsDualDisplay,
  foreignForeground,
  newProblems,
  parseProbe,
  productionRunning,
  probeScript,
  problemsIn,
  worseSnapshot,
  type ScreenSnapshot,
} from './screenState';

const exec = promisify(execFile);
const log = createLogger('screen-state');

/**
 * Every two minutes: the poll reports every five, and the server's 'covered' rule is
 * three minutes — one PowerShell (C# compile + WMI query) a minute would cost more.
 */
const PROBE_MS = 2 * 60_000;
/** While something else is in front, probe every minute so the 3-minute rule is met in time. */
const PROBE_FAST_MS = 60_000;
const FIRST_SAMPLE_MS = 20_000;
/** Windows, monitors and a frozen screen are cheap to read — every 15 s, so nothing between polls is missed. */
const INSTANT_MS = 15_000;
/** At most one early signal per this long (a flapping cable must not hammer the server). */
const EARLY_SIGNAL_MIN_MS = 60_000;
const PROBE_TIMEOUT_MS = 20_000;

/** The windows the monitor can see (WindowManager). */
export interface KioskWindows {
  mainWindow(): BrowserWindow | null;
  displayWindow(): BrowserWindow | null;
}

export interface ScreenStateOptions {
  /** A new problem appeared — send the poll now instead of waiting up to five minutes. */
  onProblem?: () => void;
}

export class ScreenStateMonitor {
  private readonly file = join(app.getPath('userData'), 'health', 'screen-state.json');
  private timer: NodeJS.Timeout | null = null;
  private probeTimer: NodeJS.Timeout | null = null;
  private windows: KioskWindows | null = null;
  private onProblem: (() => void) | null = null;
  /** Worst state since the poll last read it (consume). */
  private latch: ScreenSnapshot | null = null;
  /** The last state that counted (no problem, or every problem confirmed) and its problems. */
  private settled: ScreenSnapshot | null = null;
  private settledProblems: string[] = [];
  private confirmTimer: NodeJS.Timeout | null = null;
  /** The app is quitting — windows closing now are not a problem. */
  private stopped = false;
  private lastEarlySignalAt = 0;
  private lastDualAt: number | null = null;
  private appInstances: number | null = null;
  private foreground: string | null = null;
  private foreignSince: number | null = null;
  /** A TeamViewer session was connected at the last probe (only for logging the change). */
  private remoteSession = false;
  private probing = false;
  /** The last probe succeeded — the foreground and app-count values mean something. */
  private probed = false;
  /** webContents id → since when it has been unresponsive or dead. */
  private readonly staleSince = new Map<number, number>();
  private readonly encodedProbe = Buffer.from(probeScript(process.pid), 'utf16le').toString(
    'base64',
  );

  start(windows: KioskWindows, options: ScreenStateOptions = {}): void {
    if (this.timer) return;
    this.stopped = false;
    this.windows = windows;
    this.onProblem = options.onProblem ?? null;
    this.lastDualAt = this.readLastDualAt();
    this.timer = setInterval(() => this.observe(), INSTANT_MS);
    this.timer.unref?.();
    this.scheduleProbe(FIRST_SAMPLE_MS);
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

  /**
   * What the server should see: the worst state since the poll last read it
   * (`consume`), so a monitor unplugged for a minute between two polls is still
   * reported once. Readers that are not the poll (crash reports, the self-test)
   * leave the latch alone.
   */
  snapshot(consume = false, now = Date.now()): ScreenSnapshot {
    const current = this.instant(now);
    // A problem not yet confirmed (PROBLEM_CONFIRM_MS) is reported as the last settled state.
    const base =
      this.settled && !allKnown(problemsIn(current), this.settledProblems) ? this.settled : current;
    const worst = this.latch ? worseSnapshot(this.latch, base) : base;
    if (consume) this.latch = base;
    return worst;
  }

  /** The state right now. */
  instant(now = Date.now()): ScreenSnapshot {
    const displays = screen.getAllDisplays().length;
    if (displays >= 2) this.rememberDual(now);
    const dual =
      !e2eBlocksDisplayWindow() &&
      (expectsDualDisplay(displays, this.lastDualAt, now) || e2eForcesDisplayWindow());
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
      // During a maintenance pause the technician's programs are meant to be in front.
      foreground: maintenancePaused(now) ? null : this.foreground,
      // Unknown until a probe succeeded (off-Windows, or the probe keeps failing).
      foregroundSec: !this.probed
        ? null
        : this.foreignSince === null || maintenancePaused(now)
          ? 0
          : (now - this.foreignSince) / 1000,
      rendererStaleSec: staleFrom === null ? 0 : (now - staleFrom) / 1000,
    };
  }

  /** Called first thing on before-quit: closing windows must not be reported as missing. */
  stop(): void {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    if (this.probeTimer) clearTimeout(this.probeTimer);
    if (this.confirmTimer) clearTimeout(this.confirmTimer);
    this.timer = null;
    this.probeTimer = null;
    this.confirmTimer = null;
  }

  /**
   * Fold the current state into the latch. A new problem first waits
   * PROBLEM_CONFIRM_MS and counts only if it is still there (confirm).
   */
  private observe(): void {
    if (this.stopped) return;
    try {
      const current = this.instant();
      const problems = problemsIn(current);
      if (allKnown(problems, this.settledProblems)) {
        this.settle(current, problems);
        return;
      }
      if (this.confirmTimer) return;
      this.confirmTimer = setTimeout(() => this.confirm(problems), PROBLEM_CONFIRM_MS);
      this.confirmTimer.unref?.();
    } catch (e) {
      log.warn('Screen state not observed', { error: String(e) });
    }
  }

  private confirm(first: string[]): void {
    this.confirmTimer = null;
    if (this.stopped) return;
    try {
      const again = this.instant();
      const problems = problemsIn(again);
      // Still there (or gone) → it counts. A problem that only appeared during the
      // wait is not settled here; the next observe() starts its own wait.
      if (allKnown(problems, [...first, ...this.settledProblems])) this.settle(again, problems);
    } catch (e) {
      log.warn('Screen state not confirmed', { error: String(e) });
    }
  }

  /** The state counts: into the latch, and an early signal if a problem is new. */
  private settle(s: ScreenSnapshot, problems: string[]): void {
    this.latch = this.latch ? worseSnapshot(this.latch, s) : s;
    const added = newProblems(problems, this.settledProblems);
    this.settled = s;
    this.settledProblems = problems;
    const now = Date.now();
    if (added.length > 0 && this.onProblem && now - this.lastEarlySignalAt >= EARLY_SIGNAL_MIN_MS) {
      this.lastEarlySignalAt = now;
      log.warn('Kiosk screen problem; sending the signal early', { problems: problems.join(',') });
      this.onProblem();
    }
  }

  private scheduleProbe(delayMs: number): void {
    if (this.probeTimer) clearTimeout(this.probeTimer);
    this.probeTimer = setTimeout(() => {
      void this.sample().finally(() => {
        if (this.timer && !this.stopped)
          this.scheduleProbe(this.foreignSince !== null ? PROBE_FAST_MS : PROBE_MS);
      });
    }, delayMs);
    this.probeTimer.unref?.();
  }

  private async sample(): Promise<void> {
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
      if (probe.remote !== this.remoteSession)
        log.info(
          probe.remote
            ? 'TeamViewer session connected; screen-covered check paused'
            : 'TeamViewer session ended; screen-covered check resumed',
        );
      this.remoteSession = probe.remote;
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
      this.observe();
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
