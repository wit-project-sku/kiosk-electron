import type { FootfallDirection, FootfallLine } from '@shared/types/footfall';
import type { TrackedObject } from './types';

export interface Crossing {
  trackId: number;
  direction: FootfallDirection;
}

/**
 * Counts tracks that cross the counting line, once each.
 *
 * ── Why a line and not "how many boxes are on screen" ──────────────────
 * Because the interesting number is people who WENT PAST, and a headcount of
 * the frame answers a different question badly: someone reading the kiosk for
 * four minutes would be counted every frame, and a poster of a person would be
 * counted forever. A crossing is an event — it happens once, it has a
 * direction, and standing still cannot produce one.
 *
 * ── Why an id can only ever be counted once ────────────────────────────
 * Someone waiting for a friend by the counting line will drift back and forth
 * across it a dozen times. `countedIds` means the first crossing is the only
 * one; the id is retired the moment it fires and the tracker eventually drops
 * it. That trades a genuine second pass by the same person (rare, and they get
 * a new id once the track expires) for immunity to loitering (constant, and it
 * would otherwise dominate the data at a kiosk, which is a place people stand).
 *
 * ── Why "changed sides" and not "the last step crossed the line" ───────
 * The first version counted a track only when the segment between its last
 * two centroids straddled the line, on a frame where it was detected. That
 * misses exactly the people who are hardest to see — distant ones, whose weak
 * boxes drop out for a frame or two:
 *   - missed ON the line: the track coasts across on its prediction, and the
 *     step from the last prediction to the next real box no longer straddles;
 *   - confirmed LATE: the third sighting (min hits) arrives after the line, so
 *     the one step that did straddle happened while the track was too young.
 * Now each track remembers which side it was first SEEN on, and is counted the
 * first time a real detection puts it clearly on the other side. Predictions
 * never count (only observed positions are judged), and a hysteresis band
 * around the line keeps someone standing on it from being assigned a side by
 * box jitter.
 */
export class LineCrossingCounter {
  private readonly countedIds = new Set<number>();
  /** Side of the line each live track was first observed on: -1 before, 1 after. */
  private readonly originSide = new Map<number, -1 | 1>();

  /** Forget counted ids. Pairs with ObjectTracker.reset() — same reason. */
  reset(): void {
    this.countedIds.clear();
    this.originSide.clear();
  }

  /**
   * Judge every observed track against the line.
   *
   * @param minHits Detections a track needs before it may be counted. A person
   *   is a thing that has been seen several times in a row; one flickering box
   *   that happens to appear on the far side of the line is not.
   */
  check(
    tracks: TrackedObject[],
    line: FootfallLine,
    frameWidth: number,
    frameHeight: number,
    minHits: number,
  ): Crossing[] {
    const crossings: Crossing[] = [];
    const vertical = line.orientation === 'vertical';
    const linePosition = vertical ? line.position * frameWidth : line.position * frameHeight;

    for (const track of tracks) {
      if (this.countedIds.has(track.id)) continue;
      // A coasting track has no evidence behind its position; wait for the next
      // real detection rather than judging a prediction.
      if (track.missedFrames > 0) continue;

      const [, , w, h] = track.bbox;
      const offset = (vertical ? track.centroid.x : track.centroid.y) - linePosition;
      // A tenth of the box along the crossing axis: wide enough that a person
      // standing on the line is not given a side by jitter, narrow enough that
      // a small distant box still leaves the band within a step or two.
      const band = Math.max(2, 0.1 * (vertical ? w : h));
      const side = offset > band ? 1 : offset < -band ? -1 : 0;
      if (side === 0) continue;

      const origin = this.originSide.get(track.id);
      if (origin === undefined) {
        this.originSide.set(track.id, side);
        continue;
      }
      if (side === origin || track.hits < minHits) continue;

      // Direction along the axis the line cuts: rightwards past a vertical line,
      // downwards past a horizontal one.
      const direction: FootfallDirection = origin === -1 ? 'in' : 'out';
      this.countedIds.add(track.id);
      this.originSide.delete(track.id);
      crossings.push({ trackId: track.id, direction });
    }

    // Origins of tracks the tracker has dropped can never be used again.
    if (this.originSide.size > tracks.length) {
      const live = new Set(tracks.map((t) => t.id));
      for (const id of this.originSide.keys()) if (!live.has(id)) this.originSide.delete(id);
    }

    // The set would otherwise grow for the lifetime of the process. Ids are
    // monotonic, so anything far below the oldest live track can never recur.
    if (this.countedIds.size > 512) {
      const oldestLive = tracks.reduce((min, t) => Math.min(min, t.id), Number.MAX_SAFE_INTEGER);
      for (const id of this.countedIds) {
        if (id < oldestLive) this.countedIds.delete(id);
      }
    }

    return crossings;
  }
}
