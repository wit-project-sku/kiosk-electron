import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const userData = mkdtempSync(join(tmpdir(), 'screen-state-'));
vi.mock('electron', () => ({
  app: { getPath: () => userData, isPackaged: false, getAppMetrics: () => [], quit: vi.fn() },
  screen: { getAllDisplays: () => [{}, {}] },
}));
vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));
vi.mock('@main/core/appIdentity', () => ({ isBetaBuild: () => false }));
vi.mock('@main/core/e2e', () => ({
  e2eBlocksDisplayWindow: () => false,
  e2eForcesDisplayWindow: () => false,
}));

const { ScreenStateMonitor } = await import('@main/core/ScreenStateMonitor');

/** A live window as far as the monitor can tell. */
const liveWindow = () =>
  ({
    isDestroyed: () => false,
    webContents: { isDestroyed: () => false, isCrashed: () => false },
  }) as never;

describe('ScreenStateMonitor — a problem must last before it counts', () => {
  let display: unknown;
  let onProblem: ReturnType<typeof vi.fn<() => void>>;
  let monitor: InstanceType<typeof ScreenStateMonitor>;

  beforeEach(() => {
    vi.useFakeTimers();
    display = liveWindow();
    onProblem = vi.fn<() => void>();
    monitor = new ScreenStateMonitor();
    monitor.start(
      { mainWindow: () => liveWindow(), displayWindow: () => display as never },
      { onProblem },
    );
    vi.advanceTimersByTime(15_000); // first observe: 2/2, settled
  });

  afterEach(() => {
    monitor.stop();
    vi.useRealTimers();
  });

  it('a display window gone for good is signalled once, ~10 s after it was seen', () => {
    display = null;
    vi.advanceTimersByTime(15_000); // seen
    expect(onProblem).not.toHaveBeenCalled();
    expect(monitor.snapshot().windowsOpen).toBe(2); // not confirmed yet
    vi.advanceTimersByTime(10_000); // confirmed
    expect(onProblem).toHaveBeenCalledTimes(1);
    expect(monitor.snapshot().windowsOpen).toBe(1);
    vi.advanceTimersByTime(60_000); // still missing: not new, no more early signals
    expect(onProblem).toHaveBeenCalledTimes(1);
  });

  it('a display window back within the wait (WindowManager reopen) is never reported', () => {
    display = null;
    vi.advanceTimersByTime(15_000);
    vi.advanceTimersByTime(5_000);
    display = liveWindow();
    vi.advanceTimersByTime(30_000);
    expect(onProblem).not.toHaveBeenCalled();
    expect(monitor.snapshot(true).windowsOpen).toBe(2); // and the latch never held it
  });

  it('quitting: windows closing after stop() raise nothing', () => {
    display = null;
    vi.advanceTimersByTime(15_000); // seen, confirmation pending
    monitor.stop(); // before-quit
    vi.advanceTimersByTime(60_000);
    expect(onProblem).not.toHaveBeenCalled();
  });

  it('a confirmed problem that clears is settled back to normal', () => {
    display = null;
    vi.advanceTimersByTime(25_000);
    expect(monitor.snapshot(true).windowsOpen).toBe(1);
    display = liveWindow();
    vi.advanceTimersByTime(15_000);
    // The latch still holds the missing window once (what happened since the poll) …
    expect(monitor.snapshot(true).windowsOpen).toBe(1);
    // … then it is gone.
    expect(monitor.snapshot(true).windowsOpen).toBe(2);
  });
});
