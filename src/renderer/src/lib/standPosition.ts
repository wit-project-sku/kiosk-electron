/**
 * "Am I standing in the right place?" — 제주 capture screen (Monitor 2).
 *
 * Visitors could not tell where to stand: the overlay's footprint arc says
 * "발이 잘리지 않게 라인에 맞춰 서주세요", but nothing told them whether they had
 * managed it. This classifies one pose-model pass into a single verdict that the
 * guide turns into green / red corner brackets and a one-line hint.
 *
 * Pure: no DOM, no MediaPipe, no React — see tests/unit/renderer/standPosition.
 *
 * ── Coordinate space ──────────────────────────────────────────────────
 * Landmarks arrive SCREEN-normalized: already turned upright (FrameSource) and
 * already mirrored, exactly like the feed on glass. The feed is drawn with
 * `object-fit: fill`, so normalized frame space IS normalized screen space —
 * x 0..1 across the 2160 artboard, y 0..1 down the 3840.
 *
 * ── Where the zones come from (capture-guide.png, ×1.027 vertical stretch) ──
 *   header frost band ends ........ image y 699  → screen 718  (0.187)
 *   footprints ...... x 1000…1160, y 3510…3690  → screen y 3605…3790 (0.939…0.987),
 *                                                 centre x 0.501
 * Re-measure if the designer re-exports the overlay.
 */

/** One landmark in screen-normalized space. */
export interface ScreenLandmark {
  x: number;
  y: number;
  visibility?: number;
}

export type StandCheck =
  /** Nobody usable in frame. */
  | 'none'
  /** Feet cut off at the bottom, or head under the header band — step back. */
  | 'tooClose'
  /** Feet well above the footprint line — step forward. */
  | 'tooFar'
  /** Standing left of the footprints AS SEEN ON SCREEN — move right. */
  | 'moveRight'
  /** Standing right of the footprints as seen on screen — move left. */
  | 'moveLeft'
  /** In place, but the face is not toward the camera. */
  | 'faceAway'
  | 'ok';

/** MediaPipe pose topology — only what this file reads. */
const P = {
  NOSE: 0,
  LEFT_EYE: 2,
  RIGHT_EYE: 5,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT: 31,
  RIGHT_FOOT: 32,
} as const;

export const STAND_ZONE = {
  /** Nose must sit below this — clear of the frosted header band, with margin. */
  headMinY: 0.22,
  /**
   * Feet (lowest visible heel/toe) must land in this band. The footprints span
   * 0.939…0.987; the band is wider upward because heels read a little high in
   * the model and a visitor a few cm back is still a perfectly framed photo.
   */
  feetMinY: 0.885,
  feetMaxY: 0.995,
  /** Footprint centre and how far the body centre may drift from it. */
  centerX: 0.501,
  centerTolerance: 0.11,
} as const;

/** Below this a landmark is a guess, not a sighting. */
const VISIBLE = 0.5;
/**
 * A pose whose nose-to-hip span is under this is someone far behind the visitor
 * — the 제주 airport queue — and must not decide the verdict.
 */
const MIN_TORSO_SPAN = 0.1;

function seen(lm: ScreenLandmark | undefined): lm is ScreenLandmark {
  return !!lm && (lm.visibility ?? 1) >= VISIBLE && lm.x >= 0 && lm.x <= 1 && lm.y >= 0 && lm.y <= 1;
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

interface PersonRead {
  noseY: number | null;
  faceToward: boolean;
  /** Lowest visible foot point, or null when no foot point is visible. */
  feetY: number | null;
  /** Horizontal body centre: feet if visible, else hips, else shoulders. */
  centerX: number | null;
}

function readPerson(lms: ScreenLandmark[]): PersonRead | null {
  const nose = lms[P.NOSE];
  const hips = [lms[P.LEFT_HIP], lms[P.RIGHT_HIP]].filter(seen);
  const shoulders = [lms[P.LEFT_SHOULDER], lms[P.RIGHT_SHOULDER]].filter(seen);
  if (shoulders.length === 0 && hips.length === 0) return null;

  // Background filter: a tiny torso is somebody far behind.
  const topY = seen(nose) ? nose.y : shoulders.length ? mean(shoulders.map((s) => s.y)) : null;
  const hipY = hips.length ? mean(hips.map((h) => h.y)) : null;
  if (topY !== null && hipY !== null && hipY - topY < MIN_TORSO_SPAN) return null;

  const feet = [P.LEFT_HEEL, P.RIGHT_HEEL, P.LEFT_FOOT, P.RIGHT_FOOT, P.LEFT_ANKLE, P.RIGHT_ANKLE]
    .map((i) => lms[i])
    .filter(seen);
  const feetY = feet.length >= 2 ? Math.max(...feet.map((f) => f.y)) : null;

  const anchor = feet.length >= 2 ? feet : hips.length ? hips : shoulders;
  const eyes = [lms[P.LEFT_EYE], lms[P.RIGHT_EYE]].filter(seen);

  return {
    noseY: seen(nose) ? nose.y : null,
    faceToward: seen(nose) && eyes.length >= 1,
    feetY,
    centerX: mean(anchor.map((a) => a.x)),
  };
}

/**
 * Verdict for one frame. Every usable person is checked (함께 촬영 puts two in
 * frame); horizontal placement is judged on the group's centre.
 *
 * Order matters — the hint names the FIRST problem, and distance comes before
 * left/right because stepping back usually changes where someone stands too.
 */
export function classifyStand(poses: ScreenLandmark[][]): StandCheck {
  const people = poses.map(readPerson).filter((p): p is PersonRead => p !== null);
  if (people.length === 0) return 'none';

  // Too close: head under the header band, or feet below the frame / not found.
  if (people.some((p) => (p.noseY !== null && p.noseY < STAND_ZONE.headMinY) || p.feetY === null)) {
    return 'tooClose';
  }
  if (people.some((p) => p.feetY! > STAND_ZONE.feetMaxY)) return 'tooClose';
  if (people.some((p) => p.feetY! < STAND_ZONE.feetMinY)) return 'tooFar';

  const groupX = mean(people.map((p) => p.centerX!));
  if (groupX < STAND_ZONE.centerX - STAND_ZONE.centerTolerance) return 'moveRight';
  if (groupX > STAND_ZONE.centerX + STAND_ZONE.centerTolerance) return 'moveLeft';

  if (people.some((p) => !p.faceToward)) return 'faceAway';
  return 'ok';
}

/**
 * Debounces the verdict so the brackets do not strobe between red and green on
 * a visitor who is swaying at the band's edge. A new verdict must repeat for
 * `frames` consecutive passes before it is reported.
 */
export class StandStabilizer {
  private current: StandCheck | null = null;
  private candidate: StandCheck | null = null;
  private streak = 0;

  constructor(private readonly frames = 3) {}

  push(next: StandCheck): StandCheck | null {
    if (next === this.current) {
      this.candidate = null;
      this.streak = 0;
      return this.current;
    }
    if (next === this.candidate) {
      this.streak += 1;
    } else {
      this.candidate = next;
      this.streak = 1;
    }
    // The very first verdict is taken at once — there is nothing to flicker from.
    if (this.current === null || this.streak >= this.frames) {
      this.current = next;
      this.candidate = null;
      this.streak = 0;
    }
    return this.current;
  }

  reset(): void {
    this.current = null;
    this.candidate = null;
    this.streak = 0;
  }
}
