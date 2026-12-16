import type { FootfallLine, FootfallRotation, FootfallTuning } from '@shared/types/footfall';
import type { Detection } from './types';

/** Messages between the counting loop and detector.worker.ts. Types only. */

/** What to detect with, if the frame shows movement. */
export interface DetectParams {
  rotation: FootfallRotation;
  tuning: FootfallTuning;
  line: FootfallLine;
  zoom: boolean;
}

export type DetectorRequest =
  | { type: 'load'; tuning: FootfallTuning }
  /** A new stream: the next frame is a fresh motion baseline. */
  | { type: 'reset' }
  /** One frame: motion check, then the detector only if something moved. */
  | { type: 'frame'; id: number; bitmap: ImageBitmap; params: DetectParams };

export type DetectorResponse =
  | { type: 'loaded' }
  | { type: 'load-failed'; message: string }
  | { type: 'result'; id: number; moved: false }
  | {
      type: 'result';
      id: number;
      moved: true;
      detections: Detection[];
      width: number;
      height: number;
      /** Detector time inside the worker, ms. */
      ms: number;
    }
  | { type: 'result'; id: number; error: string };
