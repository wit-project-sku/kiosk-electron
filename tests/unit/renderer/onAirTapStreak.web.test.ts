import { describe, expect, it } from 'vitest';
import { createTapStreak } from '@layouts/lotte/onair/tapStreak';

describe('createTapStreak', () => {
  it('fires on the third quick tap, then starts over', () => {
    const tap = createTapStreak(3, 500);
    expect([0, 300, 600, 700, 800, 900].map(tap)).toEqual([false, false, true, false, false, true]);
  });

  it('a slow tap starts the count again', () => {
    const tap = createTapStreak(3, 500);
    expect([0, 300, 900, 1200, 1500].map(tap)).toEqual([false, false, false, false, true]);
  });
});
