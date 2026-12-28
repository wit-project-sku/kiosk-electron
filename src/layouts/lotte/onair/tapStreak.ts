/** Counts taps that follow each other closely; a pause starts the count again. */
export function createTapStreak(needed: number, maxGapMs: number): (now: number) => boolean {
  let count = 0;
  let last = -Infinity;
  return (now) => {
    count = now - last <= maxGapMs ? count + 1 : 1;
    last = now;
    if (count < needed) return false;
    count = 0;
    return true;
  };
}
