/** Reload a window whose renderer died after this long… */
export const CRASH_RELOAD_DELAY_MS = 3_000;
/** …but only this many times in CRASH_RELOAD_WINDOW_MS (a crash loop must not spin)… */
export const CRASH_RELOAD_MAX = 3;
export const CRASH_RELOAD_WINDOW_MS = 10 * 60_000;
/** …after that, this slowly. Never stop: nobody is at the kiosk to restart a blank window. */
export const CRASH_SLOW_RELOAD_DELAY_MS = 60_000;

/**
 * When to reload a window after each renderer crash: quickly at first, then once
 * a minute while it keeps dying, and quickly again once the crashes are old.
 */
export class CrashReloadPolicy {
  private crashes: number[] = [];

  /** Record a crash at `now` (epoch ms) and say how long to wait before reloading. */
  next(now: number): { delayMs: number; slow: boolean } {
    this.crashes = this.crashes.filter((at) => now - at <= CRASH_RELOAD_WINDOW_MS);
    const slow = this.crashes.length >= CRASH_RELOAD_MAX;
    this.crashes.push(now);
    return { delayMs: slow ? CRASH_SLOW_RELOAD_DELAY_MS : CRASH_RELOAD_DELAY_MS, slow };
  }
}
