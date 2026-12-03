import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let focused: unknown = null;
vi.mock('electron', async () => {
  const { EventEmitter: Emitter } = await import('node:events');
  const screen = new Emitter();
  const powerMonitor = new Emitter();
  return { BrowserWindow: { getFocusedWindow: () => focused }, screen, powerMonitor };
});
vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

const { keepKioskForeground } = await import('@main/windows/keepForeground');
const { resetMaintenanceForTest, toggleMaintenance } = await import('@main/windows/maintenance');

/** Enough of a BrowserWindow for keepKioskForeground. */
function fakeWindow() {
  const w = Object.assign(new EventEmitter(), {
    isDestroyed: () => false,
    isMinimized: () => false,
    isVisible: () => true,
    restore: vi.fn(),
    show: vi.fn(),
    focus: vi.fn(),
    moveTop: vi.fn(),
    setAlwaysOnTop: vi.fn(),
    hide: vi.fn(),
    showInactive: vi.fn(),
  });
  return w;
}

describe('keepKioskForeground', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    focused = null;
  });
  afterEach(() => {
    resetMaintenanceForTest();
    vi.useRealTimers();
  });

  it('touch window: topmost when shown, and takes focus back 1.5 s after another app took it', () => {
    const w = fakeWindow();
    keepKioskForeground(w as never, { reclaimFocus: true });
    w.emit('ready-to-show');
    expect(w.setAlwaysOnTop).toHaveBeenLastCalledWith(true, 'screen-saver');
    w.emit('blur');
    vi.advanceTimersByTime(1_500);
    expect(w.focus).toHaveBeenCalledTimes(1);
    expect(w.moveTop).toHaveBeenCalled();
    w.emit('closed');
  });

  it('customer display: re-made topmost every minute but never focused or activated', () => {
    const w = fakeWindow();
    keepKioskForeground(w as never, { reclaimFocus: false });
    w.emit('ready-to-show');
    w.emit('blur');
    vi.advanceTimersByTime(60_000);
    expect(w.setAlwaysOnTop).toHaveBeenCalledWith(false);
    expect(w.setAlwaysOnTop).toHaveBeenLastCalledWith(true, 'screen-saver');
    expect(w.setAlwaysOnTop.mock.calls.length).toBeGreaterThanOrEqual(4); // shown + 1 min
    expect(w.focus).not.toHaveBeenCalled();
    expect(w.moveTop).not.toHaveBeenCalled();
    w.emit('closed');
  });

  it('maintenance pause: windows hide and stay out of the way, then come back', () => {
    const touch = fakeWindow();
    const display = fakeWindow();
    keepKioskForeground(touch as never, { reclaimFocus: true });
    keepKioskForeground(display as never, { reclaimFocus: false });
    toggleMaintenance();
    expect(touch.hide).toHaveBeenCalled();
    expect(display.hide).toHaveBeenCalled();
    touch.setAlwaysOnTop.mockClear();
    touch.emit('blur');
    vi.advanceTimersByTime(5 * 60_000);
    expect(touch.focus).not.toHaveBeenCalled();
    expect(touch.setAlwaysOnTop).not.toHaveBeenCalledWith(true, 'screen-saver');
    toggleMaintenance(); // technician presses it again
    expect(touch.show).toHaveBeenCalled();
    expect(touch.focus).toHaveBeenCalled();
    expect(display.showInactive).toHaveBeenCalled();
    expect(display.focus).not.toHaveBeenCalled();
    touch.emit('closed');
    display.emit('closed');
  });
});
