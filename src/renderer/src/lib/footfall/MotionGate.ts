import type { FrameSource } from './types';

/**
 * The cheap question asked before the expensive one: did anything move?
 *
 * A kiosk corridor is empty for most of the day and all of the night. Running a
 * neural network four times a second at 3 a.m. to confirm that a wall is still a
 * wall costs real watts and real CPU on a machine that is also decoding 4K
 * video. This downsamples the frame to a 64×48 thumbnail and compares it to the
 * previous one — a few hundred microseconds — and only wakes the detector when
 * enough of it changed.
 *
 * The threshold is on the LOW side deliberately. A missed person is a permanent
 * hole in the data; a needless detector pass costs five milliseconds. Camera
 * noise, an auto-exposure adjustment, and a shadow moving across the floor all
 * pass the gate, and that is the correct trade — the detector then finds nothing
 * and the frame costs what it would have cost anyway.
 */

/** Thumbnail size. 64×48 makes a cell 10 camera pixels square, so someone
 *  walking past 10 m away (~20×50 px) still covers whole cells instead of being
 *  averaged away inside one. Still only ~3k pixels to compare. */
const GRID_WIDTH = 64;
const GRID_HEIGHT = 48;

/** Mean per-pixel luma change (0–255) that counts as "something happened". */
const MOTION_THRESHOLD = 2.5;

/**
 * The LOCAL test, which is what lets a distant person through.
 *
 * The mean above is a whole-frame average: someone near the camera moves it
 * easily, but a distant walker changes a handful of cells out of 3072, which
 * comes to well under 0.1 — the gate stayed shut and the detector never saw
 * them. So also pass when a few cells changed a LOT. Sensor noise averaged
 * over a 10×10 block is around one luma step, far below CELL_THRESHOLD, and it
 * does not cluster.
 */
const CELL_THRESHOLD = 14;
const MIN_CHANGED_CELLS = 3;

/**
 * Frames the gate lets through after motion stops.
 *
 * A person who stops walking to read the screen stops producing motion, and
 * their track would then be starved of detections and expire mid-frame. Coasting
 * for a couple of seconds keeps live tracks fed until they genuinely leave.
 */
const COAST_FRAMES = 8;

export class MotionGate {
  private readonly canvas: OffscreenCanvas;
  private readonly ctx: OffscreenCanvasRenderingContext2D | null;
  private previous: Float32Array | null = null;
  private coasting = 0;

  constructor() {
    // OffscreenCanvas, not a <canvas>: this runs in the detector worker.
    this.canvas = new OffscreenCanvas(GRID_WIDTH, GRID_HEIGHT);
    // willReadFrequently keeps Chromium from promoting this to a GPU-backed
    // canvas, which would make every getImageData a stall.
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
  }

  /** Drop history — the next frame is a fresh baseline, not a comparison. */
  reset(): void {
    this.previous = null;
    this.coasting = 0;
  }

  /**
   * @returns true when the detector should run on this frame. Fails OPEN: if the
   *   canvas is unavailable for any reason, every frame is passed through, so a
   *   broken optimization can only cost performance, never counts.
   */
  shouldDetect(frame: FrameSource): boolean {
    if (!this.ctx) return true;

    // The grid follows the frame's shape. A portrait frame (the 제주 Elgato,
    // 1080×1920) squeezed into 64×48 would make each cell 17×40 camera pixels,
    // tall enough to average a distant walker away. 48×64 keeps cells square.
    const portrait = frame.height > frame.width;
    const gridW = portrait ? GRID_HEIGHT : GRID_WIDTH;
    const gridH = portrait ? GRID_WIDTH : GRID_HEIGHT;
    if (this.canvas.width !== gridW || this.canvas.height !== gridH) {
      this.canvas.width = gridW;
      this.canvas.height = gridH;
      this.previous = null; // a different grid is not comparable
    }

    try {
      this.ctx.drawImage(frame.image, 0, 0, gridW, gridH);
    } catch {
      return true;
    }

    const { data } = this.ctx.getImageData(0, 0, gridW, gridH);
    const current = new Float32Array(gridW * gridH);
    for (let i = 0; i < current.length; i++) {
      const p = i * 4;
      // Rec. 601 luma — chroma adds nothing to a "did it change" question.
      current[i] = 0.299 * data[p]! + 0.587 * data[p + 1]! + 0.114 * data[p + 2]!;
    }

    const previous = this.previous;
    this.previous = current;
    if (!previous) return true;

    if (hasMotion(previous, current)) {
      this.coasting = COAST_FRAMES;
      return true;
    }
    if (this.coasting > 0) {
      this.coasting -= 1;
      return true;
    }
    return false;
  }
}

/** The gate's decision for two luma grids of equal size. Exported for the selftest. */
export function hasMotion(previous: Float32Array, current: Float32Array): boolean {
  let sum = 0;
  let changedCells = 0;
  for (let i = 0; i < current.length; i++) {
    const delta = Math.abs(current[i]! - previous[i]!);
    sum += delta;
    if (delta >= CELL_THRESHOLD) changedCells += 1;
  }
  return sum / current.length >= MOTION_THRESHOLD || changedCells >= MIN_CHANGED_CELLS;
}
