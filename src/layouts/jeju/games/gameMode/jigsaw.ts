/**
 * 그림 퍼즐 — the cut, the levels and which pieces start loose. No DOM in here.
 */

type Point = readonly [x: number, y: number];

export interface JigsawLevel {
  id: 'easy' | 'normal' | 'hard';
  cols: number;
  rows: number;
  /** How many pieces the player has to place. */
  missing: number;
  /** How close a piece must be dropped to its gap to lock in, artboard px. */
  snapPx: number;
  /** Light the gap up while its own piece is over it. */
  showsMatch: boolean;
}

export const LEVELS: readonly [JigsawLevel, JigsawLevel, JigsawLevel] = [
  { id: 'easy', cols: 4, rows: 5, missing: 8, snapPx: 170, showsMatch: true },
  { id: 'normal', cols: 5, rows: 7, missing: 18, snapPx: 125, showsMatch: false },
  { id: 'hard', cols: 6, rows: 8, missing: 42, snapPx: 100, showsMatch: false },
];

/** Loose pieces on show at once. The rest come in as gaps are filled. */
export const TRAY_SLOTS = 12;

export interface JigsawPiece {
  index: number;
  /** Closed outline in board px, as SVG path data. */
  path: string;
  /** Bounding box in board px, tabs included. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Cuts a board into interlocking pieces. Neighbours share the very same edge points,
 * so a finished puzzle has no gaps. The cut is seeded: the same grid gives the same
 * shapes at any board height, which lets ♿ resize a puzzle that is half done.
 */
export function cutJigsaw(
  cols: number,
  rows: number,
  width: number,
  height: number,
): JigsawPiece[] {
  const cellW = width / cols;
  const cellH = height / rows;
  const tab = 0.145 * Math.min(cellW, cellH);
  let seed = 11;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const edge = (from: Point, to: Point, isBorder: boolean): Point[] => {
    if (isBorder) return [from, to];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const side = random() < 0.5 ? 1 : -1;
    const u: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    const v: Point = [-u[1] * side, u[0] * side];
    const mid = length * (0.46 + random() * 0.08);
    const lift = 1.2 * tab;
    const neckX = 0.6 * tab;
    const neckY = lift - 0.8 * tab;
    const at = (s: number, t: number): Point => [
      from[0] + u[0] * s + v[0] * t,
      from[1] + u[1] * s + v[1] * t,
    ];
    const points: Point[] = [from];
    const curve = (p: Point, q: Point, r: Point): void => {
      for (let i = 0; i <= 8; i += 1) {
        const t = i / 8;
        const n = 1 - t;
        points.push(
          at(
            n * n * p[0] + 2 * n * t * q[0] + t * t * r[0],
            n * n * p[1] + 2 * n * t * q[1] + t * t * r[1],
          ),
        );
      }
    };
    curve([mid - 1.5 * tab, 0], [mid - 0.35 * tab, 0], [mid - neckX, neckY]);
    const start = Math.atan2(-0.8, -0.6);
    const sweep = -(2 * Math.PI - (Math.atan2(-0.8, 0.6) - start));
    for (let i = 1; i < 28; i += 1) {
      const angle = start + (sweep * i) / 28;
      points.push(at(mid + Math.cos(angle) * tab, lift + Math.sin(angle) * tab));
    }
    curve([mid + neckX, neckY], [mid + 0.35 * tab, 0], [mid + 1.5 * tab, 0]);
    points.push(to);
    return points;
  };

  // across[row][col] is the edge ABOVE a cell, down[row][col] the one on its LEFT.
  const across = Array.from({ length: rows + 1 }, (_r, j) =>
    Array.from({ length: cols }, (_c, i) =>
      edge([i * cellW, j * cellH], [(i + 1) * cellW, j * cellH], j === 0 || j === rows),
    ),
  );
  const down = Array.from({ length: rows }, (_r, j) =>
    Array.from({ length: cols + 1 }, (_c, i) =>
      edge([i * cellW, j * cellH], [i * cellW, (j + 1) * cellH], i === 0 || i === cols),
    ),
  );

  return Array.from({ length: cols * rows }, (_p, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const outline: Point[] = [
      ...(across[row]?.[col] ?? []),
      ...(down[row]?.[col + 1] ?? []),
      ...[...(across[row + 1]?.[col] ?? [])].reverse(),
      ...[...(down[row]?.[col] ?? [])].reverse(),
    ];
    const xs = outline.map((p) => p[0]);
    const ys = outline.map((p) => p[1]);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return {
      index,
      path: `M${outline.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join('L')}Z`,
      x,
      y,
      width: Math.max(...xs) - x,
      height: Math.max(...ys) - y,
    };
  });
}

/**
 * The pieces that start loose, in the order the tray hands them out. Spread over the
 * board: no two gaps touch until there is no other choice.
 */
export function pickMissing(level: JigsawLevel, random: () => number = Math.random): number[] {
  const { cols, rows, missing } = level;
  const left = Array.from({ length: cols * rows }, (_, i) => i);
  shuffle(left, random);
  const picked: number[] = [];
  const touches = (a: number, b: number): boolean =>
    Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols)) === 1;
  while (picked.length < missing) {
    const apart = left.findIndex((i) => !picked.some((p) => touches(p, i)));
    picked.push(...left.splice(Math.max(apart, 0), 1));
  }
  return shuffle(picked, random);
}

export interface JigsawProgress {
  /** The piece in each tray slot; null once there is nothing left to put there. */
  tray: readonly (number | null)[];
  placedCount: number;
}

/**
 * The piece in `slot` went home: the slot takes the next piece still waiting. Works only
 * from `progress`, so two fingers letting go at the same moment both count.
 */
export function placePiece(
  progress: JigsawProgress,
  slot: number,
  missing: readonly number[],
): JigsawProgress {
  const { tray, placedCount } = progress;
  if (tray[slot] == null) return progress;
  const handedOut = placedCount + tray.filter((index) => index !== null).length;
  const next = missing[handedOut] ?? null;
  return {
    tray: tray.map((index, i) => (i === slot ? next : index)),
    placedCount: placedCount + 1,
  };
}

function shuffle(list: number[], random: () => number): number[] {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const a = list[i];
    const b = list[j];
    if (a === undefined || b === undefined) continue;
    list[i] = b;
    list[j] = a;
  }
  return list;
}
