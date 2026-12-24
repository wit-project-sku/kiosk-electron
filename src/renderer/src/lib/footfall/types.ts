/**
 * Vision-pipeline types for 유동인구 counting.
 *
 * Boxes are `[x, y, width, height]` in the CAMERA's own pixel space, not
 * normalized and not scaled to any element on screen: the detector reports in
 * that space, the tracker compares in it, and the counting line is projected
 * into it once per frame. Nothing here is ever rendered, so there is no third
 * coordinate system to get wrong.
 */

export interface Detection {
  bbox: [number, number, number, number];
  confidence: number;
}

export interface TrackedObject {
  id: number;
  bbox: [number, number, number, number];
  confidence: number;
  centroid: { x: number; y: number };
  /** Recent centroids (a short tail, including coasted predictions). */
  path: { x: number; y: number }[];
  /** Detections this track has been matched with — noise never gets far. */
  hits: number;
  /** Consecutive frames coasting on prediction alone. */
  missedFrames: number;
  velocity: { x: number; y: number };
}

/**
 * One camera frame, wherever it lives: the hidden `<video>` on the page, or an
 * `ImageBitmap` handed to the detector worker (detector.worker.ts). The motion
 * gate and the detector never touch the page, so the same code runs in both.
 */
export interface FrameSource {
  image: TexImageSource & CanvasImageSource;
  width: number;
  height: number;
}
