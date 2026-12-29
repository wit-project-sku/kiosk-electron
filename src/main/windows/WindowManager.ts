import { app, BrowserWindow, screen, type Display } from 'electron';
import type { MonitorInfo } from '@shared/types/domain';
import { IpcEvents } from '@shared/ipc/channels';
import type { EventChannel, PayloadOf } from '@shared/ipc/contracts';
import { createLogger } from '@main/core/logger';
import type { AppContainer } from '@main/container';
import { buildBootstrapData } from '@main/bootstrap';
import { createMainWindow } from './MainWindow';
import { createDisplayWindow, pickDisplay } from './DisplayWindow';
import { createSetupWindow } from './SetupWindow';
import { e2eBlocksDisplayWindow, e2eForcesDisplayWindow } from '../core/e2e';
import { CrashReloadPolicy } from './crashReload';

const log = createLogger('window-manager');

/** Wait this long before bringing the customer display back (a monitor re-plug settles first). */
const DISPLAY_REOPEN_DELAY_MS = 5_000;
/** A photo session holds the customer display; look again this often until it ends. */
const DISPLAY_REMOVAL_RETRY_MS = 30_000;

/**
 * Owns the lifecycle of both application windows and all main->renderer
 * broadcasting. Centralizing this prevents window references from leaking into
 * services and guarantees listeners are cleaned up when windows close.
 */
export class WindowManager {
  private mainWindow: BrowserWindow | null = null;
  private displayWindow: BrowserWindow | null = null;
  private setupWindow: BrowserWindow | null = null;
  private unsubscribeDisplay: (() => void) | null = null;
  private unsubscribeSync: (() => void) | null = null;
  private unsubscribeContent: (() => void) | null = null;
  private unsubscribePhoto: (() => void) | null = null;
  private unsubscribeMotion: (() => void) | null = null;
  private unsubscribeOnAir: (() => void) | null = null;
  private unsubscribeWeather: (() => void) | null = null;
  private unsubscribeWeatherForecast: (() => void) | null = null;
  private unsubscribeFlights: (() => void) | null = null;
  private unsubscribeSailings: (() => void) | null = null;
  private unsubscribeExchange: (() => void) | null = null;
  private unsubscribeUpdater: (() => void) | null = null;
  private unsubscribeFootfall: (() => void) | null = null;
  /** The app is quitting or relaunching — a window closing now must not be brought back. */
  private quitting = false;
  /** closeDisplayWindow() asked for this close — do not reopen. */
  private displayClosingOnPurpose = false;
  private displayReopenTimer: NodeJS.Timeout | null = null;
  private displayRemovalTimer: NodeJS.Timeout | null = null;

  constructor(private readonly container: AppContainer) {}

  /** Create the operator window and auto-open the display on a 2nd monitor. */
  bootstrap(): void {
    const bootstrap = buildBootstrapData(this.container);
    app.once('before-quit', () => {
      this.quitting = true;
    });
    this.mainWindow = createMainWindow(bootstrap);
    this.mainWindow.on('closed', () => {
      this.mainWindow = null;
    });
    this.container.screenState.trackWindow(this.mainWindow);
    this.reloadOnCrash(this.mainWindow, 'main');
    this.mainWindow.webContents.once('did-finish-load', () => {
      const flights = this.container.flights.getCurrent();
      if (flights) this.broadcast(IpcEvents.FlightsChanged, flights);
      const sailings = this.container.sailings.getCurrent();
      if (sailings) this.broadcast(IpcEvents.SailingsChanged, sailings);
    });

    // Forward every display-state change to the customer window.
    this.unsubscribeDisplay = this.container.display.subscribe((state) => {
      this.broadcast(IpcEvents.DisplayStateChanged, state);
    });

    // Forward sync-queue stats so the UI can show live sync status.
    this.unsubscribeSync = this.container.sync.subscribe((stats) => {
      this.broadcast(IpcEvents.SyncStatsChanged, stats);
    });

    // A content sync also re-downloads the Localization tab. Send the table with
    // it: the renderer only reads translations at bootstrap, so without this a
    // sheet edit pulled at launch or at 02:00 waited for the NEXT restart.
    this.unsubscribeContent = this.container.sync.subscribeContent((content) => {
      this.broadcast(IpcEvents.ContentChanged, content);
      this.broadcast(IpcEvents.TranslationsChanged, this.container.translations.getInMemoryMap());
    });

    this.unsubscribePhoto = this.container.photoWorkflow.subscribe((state) => {
      this.broadcast(IpcEvents.PhotoWorkflowChanged, state);
    });

    // 제주 모션 게임. Broadcast to EVERY window, not just the display: Monitor 2
    // mounts the game from this and Monitor 1 draws its remote from the same
    // payload, so both stay in step off one message.
    this.unsubscribeMotion = this.container.motionGame.subscribe((state) => {
      this.broadcast(IpcEvents.MotionGameChanged, state);
    });

    this.unsubscribeOnAir = this.container.onAirTest.subscribe((state) => {
      this.broadcast(IpcEvents.OnAirChanged, state);
    });

    // Forward weather refreshes so the kiosk header updates without a reload.
    this.unsubscribeWeather = this.container.weather.subscribe((snapshot) => {
      this.broadcast(IpcEvents.WeatherChanged, snapshot);
    });

    // Same 30-min tick, separate payload — the 제주 weather panel reads this one.
    this.unsubscribeWeatherForecast = this.container.weather.subscribeForecast((forecast) => {
      this.broadcast(IpcEvents.WeatherForecastChanged, forecast);
    });

    this.unsubscribeFlights = this.container.flights.subscribe((snapshot) => {
      this.broadcast(IpcEvents.FlightsChanged, snapshot);
    });

    this.unsubscribeSailings = this.container.sailings.subscribe((snapshot) => {
      this.broadcast(IpcEvents.SailingsChanged, snapshot);
    });

    // Forward FX refreshes so the 환율 screen updates without a reload.
    this.unsubscribeExchange = this.container.exchange.subscribe((snapshot) => {
      this.broadcast(IpcEvents.ExchangeChanged, snapshot);
    });

    // Forward auto-update status so the UI can show checking/downloading/etc.
    this.unsubscribeUpdater = this.container.updater.subscribe((status) => {
      this.broadcast(IpcEvents.UpdateStatusChanged, status);
    });

    // Forward the 유동인구 runtime so the counting loop in the touch window knows
    // when to release the camera (a photo session) and when to take it back.
    this.unsubscribeFootfall = this.container.footfall.subscribe((runtime) => {
      this.broadcast(IpcEvents.FootfallRuntimeChanged, runtime);
    });

    // Re-evaluate monitors when the hardware setup changes.
    screen.on('display-added', this.handleDisplaysChanged);
    screen.on('display-removed', this.handleDisplaysChanged);

    // Auto-open the customer display if a second monitor is present.
    if (this.hasSecondaryDisplay()) {
      this.openDisplayWindow();
      // The touch window keeps the keyboard. It is the only window with key
      // handling in it — 제주's barrier-free keypad enumerates as a USB
      // keyboard, so whichever window holds focus is the one the pad drives.
      this.focusMain();
    }
  }

  getMainWindow(): BrowserWindow | null {
    return this.mainWindow;
  }

  focusMain(): void {
    if (!this.mainWindow) return;
    if (this.mainWindow.isMinimized()) this.mainWindow.restore();
    this.mainWindow.focus();
  }

  getDisplayWindow(): BrowserWindow | null {
    return this.displayWindow;
  }

  getSetupWindow(): BrowserWindow | null {
    return this.setupWindow;
  }

  /** Open (or bring forward) the 지점 설정 window, above the kiosk once that is on screen. */
  openSetupWindow(): void {
    if (this.setupWindow && !this.setupWindow.isDestroyed()) {
      this.setupWindow.show();
      this.setupWindow.focus();
      return;
    }
    const kiosk = this.mainWindow;
    if (kiosk && !kiosk.isVisible()) {
      kiosk.once('show', () => this.openSetupWindow());
      return;
    }
    this.setupWindow = createSetupWindow(kiosk);
    this.setupWindow.on('closed', () => {
      this.setupWindow = null;
      // Back to the touch window: it is the one with key handling (see bootstrap).
      this.focusMain();
    });
  }

  closeSetupWindow(): void {
    if (this.setupWindow && !this.setupWindow.isDestroyed()) this.setupWindow.close();
  }

  /** Open (or focus) the customer display window. Returns true if open. */
  openDisplayWindow(): boolean {
    if (e2eBlocksDisplayWindow()) return false;
    if (this.displayWindow && !this.displayWindow.isDestroyed()) {
      this.displayWindow.focus();
      return true;
    }

    const settings = this.container.settings.get();
    const display = pickDisplay(settings.preferredDisplayId);

    this.displayWindow = createDisplayWindow({
      display,
      kiosk: settings.displayKioskMode,
    });

    // Push the current state as soon as the window's renderer is ready.
    this.displayWindow.webContents.once('did-finish-load', () => {
      this.sendToDisplay(IpcEvents.DisplayStateChanged, this.container.display.getState());
    });

    const win = this.displayWindow;
    this.container.screenState.trackWindow(win);
    this.reloadOnCrash(win, 'display');
    win.on('closed', () => {
      if (this.displayWindow === win) this.displayWindow = null;
      const onPurpose = this.displayClosingOnPurpose;
      this.displayClosingOnPurpose = false;
      // Closed by something other than us (crash of the window, Alt+F4, a stray
      // tool): the customer display is part of the kiosk — bring it back.
      if (!onPurpose) this.scheduleDisplayReopen('display window closed');
    });

    return true;
  }

  /**
   * Bring the customer display back after it closed unexpectedly or a second
   * monitor (re)appeared — only while a second monitor exists and the app is not
   * on its way out.
   */
  private scheduleDisplayReopen(reason: string): void {
    if (this.quitting || this.displayReopenTimer) return;
    this.displayReopenTimer = setTimeout(() => {
      this.displayReopenTimer = null;
      if (this.quitting || !this.mainWindow) return;
      if (this.displayWindow && !this.displayWindow.isDestroyed()) return;
      if (!this.hasSecondaryDisplay()) return;
      log.warn('Reopening the customer display window', { reason });
      this.openDisplayWindow();
      this.focusMain();
    }, DISPLAY_REOPEN_DELAY_MS);
  }

  /**
   * A dead renderer leaves a blank window; reload it. A window that keeps dying
   * is reloaded only once a minute (see CrashReloadPolicy), so it neither spins
   * nor stays blank until someone restarts the kiosk.
   */
  private reloadOnCrash(win: BrowserWindow, role: string): void {
    const policy = new CrashReloadPolicy();
    let timer: NodeJS.Timeout | undefined;
    win.webContents.on('render-process-gone', (_e, details) => {
      if (details.reason === 'clean-exit' || this.quitting) return;
      const { delayMs, slow } = policy.next(Date.now());
      const context = { role, reason: details.reason, delayMs };
      if (slow) log.error('Window renderer keeps dying; reloading slowly', context);
      else log.warn('Window renderer gone; reloading', context);
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!win.isDestroyed() && !this.quitting) win.webContents.reload();
      }, delayMs);
    });
    // Back already (something else reloaded it): do not reload a working window.
    win.webContents.on('did-finish-load', () => clearTimeout(timer));
    win.on('closed', () => clearTimeout(timer));
  }

  closeDisplayWindow(): boolean {
    if (this.displayWindow && !this.displayWindow.isDestroyed()) {
      this.displayClosingOnPurpose = true;
      this.displayWindow.close();
      this.displayWindow = null;
      return true;
    }
    return false;
  }

  toggleDisplayFullscreen(): boolean {
    if (!this.displayWindow || this.displayWindow.isDestroyed()) return false;
    const next = !this.displayWindow.isFullScreen();
    this.displayWindow.setFullScreen(next);
    return next;
  }

  listMonitors(): MonitorInfo[] {
    const primary = screen.getPrimaryDisplay();
    return screen.getAllDisplays().map((d) => this.toMonitorInfo(d, primary.id));
  }

  /** Broadcast an event to every live window. */
  broadcast<E extends EventChannel>(channel: E, payload: PayloadOf<E>): void {
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.isDestroyed()) continue;
      const wc = win.webContents;
      // A window can exist while its render frame is still being (re)created
      // during startup/reload — sending then throws "Render frame was disposed".
      if (wc.isDestroyed() || wc.isCrashed() || wc.isLoading()) continue;
      try {
        wc.send(channel, payload);
      } catch {
        /* frame mid-navigation/disposed; safe to skip this window */
      }
    }
  }

  private sendToDisplay<E extends EventChannel>(channel: E, payload: PayloadOf<E>): void {
    if (this.displayWindow && !this.displayWindow.isDestroyed()) {
      this.displayWindow.webContents.send(channel, payload);
    }
  }

  /**
   * Reload every live window (dev-mode kiosk switch). The renderer re-fetches
   * `app:bootstrap` on mount, so a reload is enough to pick up a changed kiosk
   * identity — config, theme, languages and content all come from that payload.
   */
  reloadAll(): void {
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.isDestroyed() || win.webContents.isDestroyed()) continue;
      win.webContents.reload();
    }
  }

  /**
   * Destroy every window immediately, without firing close handlers.
   *
   * Used right before a relaunch: `close()` is asynchronous and can leave the
   * customer-display window painted on the second monitor while the process is
   * already handing over, which shows up as a stuck black screen.
   */
  destroyAll(): void {
    this.quitting = true;
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) win.destroy();
    }
    this.mainWindow = null;
    this.displayWindow = null;
    this.setupWindow = null;
  }

  /** Release listeners. Called on app shutdown. */
  dispose(): void {
    this.quitting = true;
    if (this.displayReopenTimer) clearTimeout(this.displayReopenTimer);
    this.displayReopenTimer = null;
    if (this.displayRemovalTimer) clearTimeout(this.displayRemovalTimer);
    this.displayRemovalTimer = null;
    this.unsubscribeDisplay?.();
    this.unsubscribeDisplay = null;
    this.unsubscribeSync?.();
    this.unsubscribeSync = null;
    this.unsubscribeContent?.();
    this.unsubscribeContent = null;
    this.unsubscribePhoto?.();
    this.unsubscribePhoto = null;
    this.unsubscribeMotion?.();
    this.unsubscribeMotion = null;
    this.unsubscribeOnAir?.();
    this.unsubscribeOnAir = null;
    this.unsubscribeWeather?.();
    this.unsubscribeWeather = null;
    this.unsubscribeWeatherForecast?.();
    this.unsubscribeWeatherForecast = null;
    this.unsubscribeFlights?.();
    this.unsubscribeFlights = null;
    this.unsubscribeSailings?.();
    this.unsubscribeSailings = null;
    this.unsubscribeExchange?.();
    this.unsubscribeExchange = null;
    this.unsubscribeUpdater?.();
    this.unsubscribeUpdater = null;
    this.unsubscribeFootfall?.();
    this.unsubscribeFootfall = null;
    screen.removeListener('display-added', this.handleDisplaysChanged);
    screen.removeListener('display-removed', this.handleDisplaysChanged);
  }

  private hasSecondaryDisplay(): boolean {
    if (e2eBlocksDisplayWindow()) return false;
    return screen.getAllDisplays().length > 1 || e2eForcesDisplayWindow();
  }

  private readonly handleDisplaysChanged = (): void => {
    const monitors = this.listMonitors();
    log.info('Monitor configuration changed', { count: monitors.length });
    this.broadcast(IpcEvents.MonitorsChanged, monitors);
    const hasDisplayWindow = !!this.displayWindow && !this.displayWindow.isDestroyed();
    if (this.hasSecondaryDisplay() && !hasDisplayWindow) {
      this.scheduleDisplayReopen('second monitor connected');
    } else if (!this.hasSecondaryDisplay() && hasDisplayWindow) {
      this.scheduleDisplayRemovalCheck();
    }
  };

  /**
   * The second monitor is gone: Windows moves the fullscreen customer display
   * onto the touch screen and covers it — close it; it returns with the monitor.
   * Not at once: a monitor waking from power-save drops out for a moment. And
   * not during a photo session, whose state both screens share — wait for it to end.
   */
  private scheduleDisplayRemovalCheck(delayMs = DISPLAY_REOPEN_DELAY_MS): void {
    if (this.quitting || this.displayRemovalTimer) return;
    this.displayRemovalTimer = setTimeout(() => {
      this.displayRemovalTimer = null;
      if (this.quitting || this.hasSecondaryDisplay()) return;
      if (!this.displayWindow || this.displayWindow.isDestroyed()) return;
      if (this.container.photoWorkflow.getState().phase !== 'idle') {
        this.scheduleDisplayRemovalCheck(DISPLAY_REMOVAL_RETRY_MS);
        return;
      }
      log.warn('Second monitor removed; closing the customer display until it returns');
      this.closeDisplayWindow();
    }, delayMs);
  }

  private toMonitorInfo(display: Display, primaryId: number): MonitorInfo {
    return {
      id: display.id,
      label: display.label || `Display ${display.id}`,
      bounds: display.bounds,
      isPrimary: display.id === primaryId,
    };
  }
}
