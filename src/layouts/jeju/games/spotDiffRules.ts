/**
 * The rules of 틀린그림찾기, shared by the framed board (JejuSpotDiffGame) and 제주's
 * full-screen one (gameMode/SpotDiffBoard) so both play the same game.
 */
import type { SpotDiffSpot } from '@shared/types/spotDiff';

/** Wrong taps allowed before the round is lost. */
export const MAX_LIVES = 5;
/**
 * How many differences the visitor has to find to win — the frame's "1/5".
 *
 * ★ A puzzle normally ships ~10 diffs and EVERY one stays a valid target — the
 * player just needs any five. That is what keeps a repeated puzzle interesting:
 * the five they happen to find differ each time, so the same picture plays like
 * a new board. Do not "select five and ignore the rest" — that throws the
 * variety away and makes a real difference read as a wrong tap.
 */
export const SPOT_TARGET = 5;
/**
 * Game clock. Longer than the 60s AI hold on purpose — a game that always ended
 * first would never actually be the thing the visitor is waiting on, and the
 * screen would just go back to staring at a spinner.
 */
export const GAME_SECONDS = 90;
/** Free hints per round. */
export const MAX_HINTS = 1;
/** How long a hint ring stays up. */
export const HINT_MS = 3000;
/** How long the ✕ stays on a wrong tap. */
export const MISS_MS = 700;

/** Distance test in NORMALIZED image space — see the note in shared/types/spotDiff. */
export function hitSpot(
  spots: readonly SpotDiffSpot[],
  found: ReadonlySet<string>,
  x: number,
  y: number,
  aspect: number,
): { spot: SpotDiffSpot; alreadyFound: boolean } | null {
  let best: { spot: SpotDiffSpot; d: number; already: boolean } | null = null;
  for (const spot of spots) {
    // y is a fraction of HEIGHT while r is a fraction of WIDTH, so the vertical
    // delta has to be converted into width-units before the two are compared —
    // otherwise the hit area is an ellipse and tall images play unfairly.
    const dx = x - spot.x;
    const dy = (y - spot.y) / aspect;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > spot.r) continue;
    const already = found.has(spot.id);
    // An UNFOUND difference beats an already-found one no matter which centre is
    // nearer. Two hit circles can overlap — nothing stops the CMS from placing
    // them that way — and picking purely by distance would let a found spot
    // shadow its neighbour, leaving a difference that can never be claimed.
    const better =
      best === null || (best.already && !already) || (best.already === already && d < best.d);
    if (better) best = { spot, d, already };
  }
  if (!best) return null;
  return { spot: best.spot, alreadyFound: best.already };
}
