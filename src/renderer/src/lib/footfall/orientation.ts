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
 * the vertical counting line, and every hour reads zero. A quarter-turned
 * driver can only ever produce a portrait frame, so a landscape one at such a venue is
 * proof the turn is missing, and the counter applies the same turn itself.
 */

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
