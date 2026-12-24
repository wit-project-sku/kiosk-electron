import type { FootfallOrientation, FootfallRotation, FootfallTuning } from '@shared/types/footfall';

/**
 * Turning the camera frame upright for counting, and adjusting the rate for a
 * portrait frame. Type-only imports, so the selftest can load this file directly.
 *
 * ── The 제주 Elgato ─────────────────────────────────────────────────────
 * It is mounted sideways and Windows is set to rotate it 90° LEFT, so the
 * driver delivers an UPRIGHT PORTRAIT frame (1080×1920) and the app turns it
 * by 0. That is the normal case, and counting has to leave it alone: no
 * landscape size request (Chromium would crop the portrait frame to fit it) and
 * no second turn.
 *
 * The Windows setting does not ship with the build. A driver update, a reimage or
 * a swapped camera drops it silently, and the frame arrives LANDSCAPE with
 * the scene on its side. People then walk up and down the picture, never across
 * the vertical counting line, and every hour reads zero.
 *
 * A landscape frame at such a venue is AMBIGUOUS, though. It means one of two things:
 *  · the camera is mounted sideways and the Windows turn is missing: people
 *    lie on their side, and the frame must be turned by the driver rotation;
 *  · the camera is mounted normally (an office test PC set to a 제주 site, a
 *    camera swapped for an upright one): people already stand upright, and
 *    turning the frame would lay them on their side instead.
 * Turning blindly cost a whole test day of zeros on the office kiosk. So in that
 * case both are tried ({@link rotationCandidates}), and {@link OrientationProbe}
 * keeps the one the person detector actually finds people in.
 */

/**
 * The turns worth trying for a `width × height` frame, most likely first.
 * One entry means there is nothing to decide.
 */
export function rotationCandidates(
  width: number,
  height: number,
  orientation: FootfallOrientation,
): FootfallRotation[] {
  const quarterDriver = orientation.driver === 90 || orientation.driver === 270;
  if (quarterDriver && width > height && height > 0) {
    return [orientation.driver as FootfallRotation, 0];
  }
  return [frameRotation(width, height, orientation)];
}

/**
 * Picks between candidate turns by where people are actually found.
 *
 * The model is trained on upright people. In the wrong turn it finds a person
 * lying on their side rarely and weakly. Every frame with movement runs each
 * candidate, and a candidate gets a point for a frame in which it found a
 * person at tracking strength. The first to reach `minEvidence` points with at
 * least twice the other's points wins. Until then nothing is decided, and the
 * counter keeps each candidate's crossings aside (see useFootfallCounter).
 */
export class OrientationProbe {
  private readonly points = new Map<FootfallRotation, number>();

  constructor(
    readonly candidates: readonly FootfallRotation[],
    private readonly minEvidence = 6,
  ) {
    for (const rotation of candidates) this.points.set(rotation, 0);
  }

  /** One frame's strongest person score for one candidate turn. */
  record(rotation: FootfallRotation, bestScore: number, threshold: number): void {
    const current = this.points.get(rotation);
    if (current === undefined || bestScore < threshold) return;
    this.points.set(rotation, current + 1);
  }

  /** The winning turn, or null while undecided. A single candidate is decided at once. */
  decided(): FootfallRotation | null {
    if (this.candidates.length === 1) return this.candidates[0]!;
    const ranked = [...this.points.entries()].sort((a, b) => b[1] - a[1]);
    const [top, second] = ranked;
    if (!top || top[1] < this.minEvidence) return null;
    if (second && top[1] < second[1] * 2) return null;
    return top[0];
  }

  /** The current leader, if it has any points at all. For a shutdown mid-probe. */
  leader(): FootfallRotation | null {
    const ranked = [...this.points.entries()].sort((a, b) => b[1] - a[1]);
    const top = ranked[0];
    if (!top || top[1] === 0) return null;
    if (ranked[1] && ranked[1][1] === top[1]) return null;
    return top[0];
  }

  /** Points per candidate, for the diagnostic log line. */
  evidence(): Record<string, number> {
    return Object.fromEntries([...this.points.entries()].map(([r, n]) => [String(r), n]));
  }
}

/** Degrees clockwise to turn a `width × height` frame so the people in it stand upright. */
export function frameRotation(
  width: number,
  height: number,
  orientation: FootfallOrientation,
): FootfallRotation {
  const quarterDriver = orientation.driver === 90 || orientation.driver === 270;
  if (quarterDriver && width > 0 && height > 0) {
    // Portrait: the driver did its job. Landscape: it did not; do it for it.
    return width > height ? (orientation.driver as FootfallRotation) : 0;
  }
  return orientation.app;
}

/** Frame size after the turn. A quarter turn swaps the axes. */
export function uprightSize(
  width: number,
  height: number,
  rotation: FootfallRotation,
): { width: number; height: number } {
  return rotation === 90 || rotation === 270
    ? { width: height, height: width }
    : { width, height };
}

/**
 * How much faster a portrait frame has to be sampled.
 *
 * The tuning numbers (6 fps, an 18-frame coast, 8 warm-up frames) were set for
 * a LANDSCAPE view. A portrait frame is the same camera turned on its side, so
 * its width is the landscape height: 9/16 as wide. Someone walking across it
 * is in view for 9/16 of the time. A person passing a metre or two in front of
 * the kiosk crosses a portrait frame in well under a second. At 6 fps that
 * gives three or four sightings, against the three a track needs before it may count.
 * Scaling the rate by 16/9 restores the sightings per crossing. The frame-counted
 * windows scale with it, so they still mean the same number of SECONDS.
 */
const PORTRAIT_RATE = 16 / 9;
const MAX_FPS = 15;

/** The tuning to run with for a frame of this upright shape. Landscape returns it unchanged. */
export function tuningForFrame(
  tuning: FootfallTuning,
  uprightWidth: number,
  uprightHeight: number,
): FootfallTuning {
  if (!(uprightHeight > uprightWidth)) return tuning;
  const fps = Math.min(MAX_FPS, tuning.targetFps * PORTRAIT_RATE);
  const factor = fps / tuning.targetFps;
  return {
    ...tuning,
    targetFps: fps,
    maxTrackAge: Math.round(tuning.maxTrackAge * factor),
    warmupFrames: Math.round(tuning.warmupFrames * factor),
  };
}
