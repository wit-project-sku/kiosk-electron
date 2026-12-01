/**
 * 원격 작업용 점검 모드 — the kiosk steps aside for a technician.
 *
 * Every kiosk window is always on top and the touch window takes focus back
 * 1.5 s after anything else gets it (keepForeground). With the Windows lockdown
 * (scripts/lockdown-kiosk.ps1: no Win keys, no edge swipe) a technician on
 * TeamViewer had no way to reach anything else on the PC.
 *
 * MAINTENANCE_SHORTCUT toggles it: the kiosk windows hide and stop reclaiming
 * the screen for MAINTENANCE_MS, then come back on their own (a forgotten pause
 * must not leave a kiosk dark). Visitors cannot press it — the touch screen has
 * no keyboard, and 제주's keypad has no Ctrl/Alt/Shift.
 */
import { createLogger } from '@main/core/logger';

const log = createLogger('maintenance');

/** Electron accelerator. TeamViewer sends it from the technician's keyboard. */
export const MAINTENANCE_SHORTCUT = 'Control+Alt+Shift+K';
/** How long the kiosk stays out of the way before it returns by itself. */
export const MAINTENANCE_MS = 15 * 60_000;

type Listener = (paused: boolean) => void;

let pausedUntil = 0;
let endTimer: NodeJS.Timeout | null = null;
const listeners = new Set<Listener>();

/** The kiosk is stepping aside — do not take the screen back. */
export function maintenancePaused(now = Date.now()): boolean {
  return now < pausedUntil;
}

/** Start the pause, or end it early if one is running. Returns the new state. */
export function toggleMaintenance(now = Date.now()): boolean {
  if (endTimer) clearTimeout(endTimer);
  endTimer = null;
  if (maintenancePaused(now)) {
    pausedUntil = 0;
    log.info('Maintenance pause ended by the shortcut');
  } else {
    pausedUntil = now + MAINTENANCE_MS;
    endTimer = setTimeout(() => {
      endTimer = null;
      pausedUntil = 0;
      log.info('Maintenance pause over; the kiosk is back');
      emit(false);
    }, MAINTENANCE_MS);
    endTimer.unref?.();
    log.warn('Maintenance pause: kiosk windows hidden', { minutes: MAINTENANCE_MS / 60_000 });
  }
  const paused = maintenancePaused(now);
  emit(paused);
  return paused;
}

export function onMaintenanceChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(paused: boolean): void {
  for (const l of listeners) {
    try {
      l(paused);
    } catch (e) {
      log.warn('Maintenance listener failed', { error: String(e) });
    }
  }
}

/** Tests only. */
export function resetMaintenanceForTest(): void {
  if (endTimer) clearTimeout(endTimer);
  endTimer = null;
  pausedUntil = 0;
  listeners.clear();
}
