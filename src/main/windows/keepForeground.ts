import { BrowserWindow, powerMonitor, screen } from 'electron';
import { createLogger } from '@main/core/logger';
import { maintenancePaused, onMaintenanceChange } from './maintenance';

const log = createLogger('kiosk-foreground');

/** How long another app may hold focus before the kiosk takes it back. */
const RECLAIM_DELAY_MS = 1500;
/** Re-assert topmost this often, for the cases that drop it without a blur. */
const REASSERT_INTERVAL_MS = 60_000;

export interface KeepOnTopOptions {
  /**
   * Take keyboard focus back when another app holds it (touch window, packaged
   * builds). Never for the customer display: focus belongs to the touch window —
   * 제주's keypad is a USB keyboard and drives whichever window has focus.
   */
  reclaimFocus: boolean;
}

/**
 * Keep a kiosk window above every other app — the touch window and the
 * customer display, in every build (user decision 2026-12-01: alwaysOnTop is
 * always true).
 *
 * `alwaysOnTop` in the BrowserWindow options is not enough on Windows: it is
 * set once, at the default ('floating') level, and Windows can drop a window's
 * topmost flag after a monitor sleeps/wakes, a display change, a resume, or
 * Explorer restarting. After that, any window that comes up — Chrome on
 * 인사동 쉼터, 2026-11-24/25 — draws over the kiosk and stays there.
 *
 * So: topmost at the 'screen-saver' level, re-applied on every event that can
 * drop it and once a minute; and when focus goes to ANOTHER app (not one of
 * ours — the 지점 설정 window and dialogs are ours, and owned by this window
 * so they stay above it), take it back after a short grace.
 *
 * The customer display had none of this until 2026-12-01, so Chrome opened on
 * monitor 2 stayed over it (W007, 11/30). It gets the topmost part only — Windows
 * places a window re-made topmost at the top of the topmost band without
 * activating it, so focus stays on the touch window.
 */
export function keepKioskForeground(
  window: BrowserWindow,
  options: KeepOnTopOptions = { reclaimFocus: true },
): void {
  let reclaimTimer: NodeJS.Timeout | null = null;

  const assertTopmost = (): void => {
    if (window.isDestroyed() || maintenancePaused()) return;
    // Off then on: Windows ignores a "set topmost" on a window it still
    // believes is topmost, even when it has in fact lost that place.
    window.setAlwaysOnTop(false);
    window.setAlwaysOnTop(true, 'screen-saver');
    // moveTop may activate the window — only where focus is ours to take.
    if (options.reclaimFocus) window.moveTop();
  };

  const reclaim = (reason: string): void => {
    if (!options.reclaimFocus || window.isDestroyed() || maintenancePaused()) return;
    // Focus is on one of our own windows (setup, display, a dialog): leave it.
    if (BrowserWindow.getFocusedWindow() != null) return;
    log.warn('Another app held focus over the kiosk; taking it back', { reason });
    if (window.isMinimized()) window.restore();
    if (!window.isVisible()) window.show();
    assertTopmost();
    window.focus();
  };

  const onBlur = (): void => {
    if (reclaimTimer) clearTimeout(reclaimTimer);
    reclaimTimer = setTimeout(() => {
      reclaimTimer = null;
      reclaim('blur');
    }, RECLAIM_DELAY_MS);
  };

  const onFocus = (): void => {
    if (reclaimTimer) clearTimeout(reclaimTimer);
    reclaimTimer = null;
  };

  const onSystemChange = (): void => {
    assertTopmost();
    reclaim('system');
  };

  window.once('ready-to-show', assertTopmost);
  if (options.reclaimFocus) {
    window.on('blur', onBlur);
    window.on('focus', onFocus);
    window.on('minimize', onBlur);
    window.on('hide', onBlur);
  }

  screen.on('display-added', onSystemChange);
  screen.on('display-removed', onSystemChange);
  screen.on('display-metrics-changed', onSystemChange);
  powerMonitor.on('resume', onSystemChange);
  powerMonitor.on('unlock-screen', onSystemChange);

  // 원격 작업용 점검 모드 (maintenance.ts): step aside, then come back.
  const offMaintenance = onMaintenanceChange((paused) => {
    if (window.isDestroyed()) return;
    if (paused) {
      if (reclaimTimer) clearTimeout(reclaimTimer);
      reclaimTimer = null;
      window.setAlwaysOnTop(false);
      window.hide();
      return;
    }
    if (options.reclaimFocus) window.show();
    else window.showInactive();
    assertTopmost();
    if (options.reclaimFocus) window.focus();
  });

  const interval = setInterval(() => {
    assertTopmost();
    reclaim('interval');
  }, REASSERT_INTERVAL_MS);

  window.once('closed', () => {
    if (reclaimTimer) clearTimeout(reclaimTimer);
    clearInterval(interval);
    offMaintenance();
    screen.removeListener('display-added', onSystemChange);
    screen.removeListener('display-removed', onSystemChange);
    screen.removeListener('display-metrics-changed', onSystemChange);
    powerMonitor.removeListener('resume', onSystemChange);
    powerMonitor.removeListener('unlock-screen', onSystemChange);
  });
}
