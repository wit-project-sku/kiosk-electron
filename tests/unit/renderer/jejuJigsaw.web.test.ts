import { describe, expect, it } from 'vitest';
import {
  LEVELS,
  TRAY_SLOTS,
  cutJigsaw,
  pickMissing,
  placePiece,
  type JigsawProgress,
} from '@layouts/jeju/games/gameMode/jigsaw';

/** Shoelace area of a piece's outline. */
function areaOf(path: string): number {
  const points = path
    .slice(1, -1)
    .split('L')
    .map((pair) => pair.split(' ').map(Number) as [number, number]);
  return Math.abs(
    points.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = points[(i + 1) % points.length] ?? [0, 0];
      return sum + x * nextY - nextX * y;
    }, 0) / 2,
  );
}

describe('제주 그림 퍼즐', () => {
  it.each(LEVELS)('$id: the pieces cover the whole board, standing and in ♿', (level) => {
    for (const height of [2420, 1530]) {
      const pieces = cutJigsaw(level.cols, level.rows, 2160, height);
      expect(pieces).toHaveLength(level.cols * level.rows);
      const covered = pieces.reduce((sum, piece) => sum + areaOf(piece.path), 0);
      expect(covered / (2160 * height)).toBeCloseTo(1, 4);
    }
  });

  it('cuts the same shapes at both heights, so ♿ can resize a half-done puzzle', () => {
    const tabsOf = (height: number): boolean[] =>
      cutJigsaw(5, 7, 2160, height).map((p) => p.width > 2160 / 5 + 1);
    expect(tabsOf(1530)).toEqual(tabsOf(2420));
  });

  it.each(LEVELS)('$id: hands out exactly the missing pieces, each once', (level) => {
    for (let round = 0; round < 50; round += 1) {
      const missing = pickMissing(level);
      expect(missing).toHaveLength(level.missing);
      expect(new Set(missing).size).toBe(level.missing);
      expect(missing.every((i) => i >= 0 && i < level.cols * level.rows)).toBe(true);
    }
  });

  it.each(LEVELS)('$id: every loose piece passes through the tray exactly once', (level) => {
    const missing = pickMissing(level);
    let progress: JigsawProgress = { tray: missing.slice(0, TRAY_SLOTS), placedCount: 0 };
    const placed: number[] = [];
    while (progress.placedCount < level.missing) {
      const filled = progress.tray.flatMap((index, slot) => (index === null ? [] : [slot]));
      const slot = filled[placed.length % filled.length]!;
      placed.push(progress.tray[slot]!);
      progress = placePiece(progress, slot, missing);
      const inTray = progress.tray.filter((index) => index !== null);
      expect(new Set(inTray).size).toBe(inTray.length);
      expect(inTray).toHaveLength(Math.min(TRAY_SLOTS, level.missing - placed.length));
    }
    expect(placed.sort((a, b) => a - b)).toEqual([...missing].sort((a, b) => a - b));
  });

  it('keeps the gaps apart where there is room', () => {
    const level = LEVELS[0];
    const missing = pickMissing({ ...level, missing: 4 });
    for (const a of missing) {
      const isTouching = missing.some(
        (b) => b === a + level.cols || (b === a + 1 && b % level.cols !== 0),
      );
      expect(isTouching).toBe(false);
    }
  });

  it('gets harder with every level, and leaves something on the board to build on', () => {
    LEVELS.forEach((level, i) => {
      const previous = LEVELS[i - 1];
      expect(level.missing).toBeLessThan(level.cols * level.rows);
      if (!previous) return;
      expect(level.missing).toBeGreaterThan(previous.missing);
      expect(level.cols * level.rows).toBeGreaterThan(previous.cols * previous.rows);
      expect(level.snapPx).toBeLessThan(previous.snapPx);
    });
    expect(LEVELS[0].missing).toBeLessThanOrEqual(TRAY_SLOTS);
  });
});
