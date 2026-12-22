import type { FootfallLine } from '@shared/types/footfall';
import type { Detection } from './types';

/**
 * Far-field helpers for 유동인구 counting: the zoom window, mapping its boxes
 * back into the frame, merging them with the full-frame pass, and the sanity
 * filter that small boxes have to survive.
 *
 * ── Why a second, zoomed pass ──────────────────────────────────────────
 * EfficientDet-Lite0 resizes whatever it is given to 320×320. A 640×480 frame
 * is therefore seen at half scale, and someone walking past 10 m away — maybe
 * 20×50 px in the camera — reaches the model as a 10×25 smudge, below what it
 * reliably finds. But a vertical counting line has a useful property: every
 * person who is COUNTED is, at that moment, standing on the line. So the only
 * part of the frame that needs to be seen well is a band around the line.
 * Cropping that band and running the detector on it a second time doubles the
 * magnification exactly where the count happens, for one extra pass, and
 * needs no new model in the installer. On CPU (PersonDetector: the GPU delegate
 * is broken) a pass costs ~50 ms, and the counter drops this pass rather than
 * its frame rate: see ZOOM_MAX_FRAME_MS in useFootfallCounter.
 *
 * Everything here is pure geometry so the selftest can exercise it.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The detector's own input size. Feeding it more pixels than this buys nothing. */
export const MODEL_INPUT = 320;

/**
 * The region to zoom into, in camera pixels, or null when zoom is off.
 *
 * Square-ish (the model input is square, so any other shape is letterboxed and
 * wastes resolution), `fraction` of the frame wide, centred on the counting
 * line and on the frame's vertical middle — where a level-mounted camera sees
 * the bodies of distant people.
 */
export function zoomWindow(
  line: FootfallLine,
  frameWidth: number,
  frameHeight: number,
  fraction: number,
): Rect | null {
  if (!(fraction >= 0.15) || frameWidth <= 0 || frameHeight <= 0) return null;

  const width = Math.round(Math.min(frameWidth, fraction * frameWidth));
  const height = Math.round(Math.min(frameHeight, width));
  if (width >= frameWidth && height >= frameHeight) return null; // that is just the full pass

  const centreX = line.orientation === 'vertical' ? line.position * frameWidth : frameWidth / 2;
  const centreY = line.orientation === 'horizontal' ? line.position * frameHeight : frameHeight / 2;

  return {
    x: Math.round(clamp(centreX - width / 2, 0, frameWidth - width)),
    y: Math.round(clamp(centreY - height / 2, 0, frameHeight - height)),
    width,
    height,
  };
}

/**
 * Bring zoom-pass boxes back into frame coordinates.
 *
 * @param scale canvas pixels per camera pixel (≤ 1; the crop is drawn at most
 *   at the model's input size).
 *
 * A box touching an INNER edge of the crop is someone cut in half by it — a
 * near person larger than the window, or someone half inside it. Their box
 * would be short and off-centre, and feeding it to the tracker next to the
 * full-frame box of the same person makes the centroid jump. The full pass
 * sees those people whole, so those boxes are simply dropped. Edges that are
 * also the frame's edges are not "inner", and boxes there are kept.
 */
export function mapZoomDetections(
  detections: Detection[],
  rect: Rect,
  scale: number,
  frameWidth: number,
  frameHeight: number,
): Detection[] {
  const edge = 2 / scale; // two canvas pixels, in camera pixels
  const out: Detection[] = [];
  for (const detection of detections) {
    const [cx, cy, cw, ch] = detection.bbox;
    const x = rect.x + cx / scale;
    const y = rect.y + cy / scale;
    const w = cw / scale;
    const h = ch / scale;

    const touchesLeft = rect.x > 0 && x - rect.x <= edge;
    const touchesTop = rect.y > 0 && y - rect.y <= edge;
    const touchesRight = rect.x + rect.width < frameWidth && rect.x + rect.width - (x + w) <= edge;
    const touchesBottom =
      rect.y + rect.height < frameHeight && rect.y + rect.height - (y + h) <= edge;
    if (touchesLeft || touchesTop || touchesRight || touchesBottom) continue;

    out.push({ bbox: [x, y, w, h], confidence: detection.confidence });
  }
  return out;
}

/**
 * Non-maximum suppression across the two passes.
 *
 * The same person is usually found by both. Keep the more confident box and
 * drop the other when they overlap (IoU) or when one sits mostly inside the
 * other (a torso box inside a body box) — either way it is one person, and
 * two boxes would start two tracks and count them twice.
 */
export function mergeDetections(...passes: Detection[][]): Detection[] {
  const all = passes.flat().sort((a, b) => b.confidence - a.confidence);
  const kept: Detection[] = [];
  for (const candidate of all) {
    const duplicate = kept.some((k) => {
      const overlap = intersection(k.bbox, candidate.bbox);
      if (overlap === 0) return false;
      const areaK = k.bbox[2] * k.bbox[3];
      const areaC = candidate.bbox[2] * candidate.bbox[3];
      const iou = overlap / (areaK + areaC - overlap);
      return iou > 0.45 || overlap / Math.min(areaK, areaC) > 0.7;
    });
    if (!duplicate) kept.push(candidate);
  }
  return kept;
}

/**
 * Boxes worth tracking.
 *
 * `minAreaRatio` is the operator's floor. Below SMALL_BOX the detector's false
 * positives get common (a bin, a bag, a chair back), and the cheapest tell is
 * shape: a standing or walking person is clearly taller than wide, and those
 * objects usually are not. Big boxes are exempt — a near person cut off at the
 * frame's bottom edge can be wide, and is certainly a person.
 */
const SMALL_BOX = 0.015;

export function filterPeople(
  detections: Detection[],
  frameArea: number,
  minAreaRatio: number,
): Detection[] {
  if (frameArea <= 0) return [];
  return detections.filter(({ bbox: [, , w, h] }) => {
    const ratio = (w * h) / frameArea;
    if (ratio < minAreaRatio) return false;
    if (ratio < SMALL_BOX && h < w * 1.1) return false;
    return true;
  });
}

function intersection(
  a: [number, number, number, number],
  b: [number, number, number, number],
): number {
  const x1 = Math.max(a[0], b[0]);
  const y1 = Math.max(a[1], b[1]);
  const x2 = Math.min(a[0] + a[2], b[0] + b[2]);
  const y2 = Math.min(a[1] + a[3], b[1] + b[3]);
  return Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
