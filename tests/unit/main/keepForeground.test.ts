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
  });
  return w;
}

describe('keepKioskForeground', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    focused = null;
  });
  afterEach(() => vi.useRealTimers());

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
});
