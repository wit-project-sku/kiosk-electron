import { describe, expect, it } from 'vitest';
import {
  CRASH_RELOAD_DELAY_MS,
  CRASH_RELOAD_MAX,
  CRASH_RELOAD_WINDOW_MS,
  CRASH_SLOW_RELOAD_DELAY_MS,
  CrashReloadPolicy,
} from '@main/windows/crashReload';

const FAST = { delayMs: CRASH_RELOAD_DELAY_MS, slow: false };
const SLOW = { delayMs: CRASH_SLOW_RELOAD_DELAY_MS, slow: true };

describe('CrashReloadPolicy', () => {
  it('reloads quickly for the first crashes, then slowly, and never gives up', () => {
    const policy = new CrashReloadPolicy();
    let now = 0;
    for (let i = 0; i < CRASH_RELOAD_MAX; i += 1) {
      expect(policy.next(now)).toEqual(FAST);
      now += 7_000;
    }
    for (let i = 0; i < 20; i += 1) {
      expect(policy.next(now)).toEqual(SLOW);
      now += CRASH_SLOW_RELOAD_DELAY_MS + 5_000;
    }
  });

  it('is quick again once the earlier crashes are old', () => {
    const policy = new CrashReloadPolicy();
    for (let i = 0; i < CRASH_RELOAD_MAX; i += 1) policy.next(i);
    expect(policy.next(1_000)).toEqual(SLOW);
    expect(policy.next(1_000 + CRASH_RELOAD_WINDOW_MS + 1)).toEqual(FAST);
  });

  it('keeps each window on its own count', () => {
    const main = new CrashReloadPolicy();
    const display = new CrashReloadPolicy();
    for (let i = 0; i <= CRASH_RELOAD_MAX; i += 1) display.next(i);
    expect(main.next(10)).toEqual(FAST);
  });
});
