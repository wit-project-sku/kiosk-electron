import type { FootfallTuning } from '@shared/types/footfall';
import type { DetectParams, DetectorRequest, DetectorResponse } from './detectorProtocol';
import { MotionGate } from './MotionGate';
import { PersonDetector, videoFrame } from './PersonDetector';
import type { Detection } from './types';

/**
 * The person detector as the counting loop sees it: a frame in, people out.
 *
 * Normally both the motion check and the detector run in detector.worker.ts,
 * on a thread of its own, so the kiosk screen never waits for them (a CPU pass
 * is 50–100 ms; the motion check's frame copy 15–25 ms). The page only starts
 * an ImageBitmap of the frame, hands it over without a pixel copy, and waits
 * for the answer without blocking.
 *
 * If the worker cannot start (an unexpected build, a sandbox that refuses
 * workers), counting falls back to running the detector on the page, as it did
 * before the worker existed. That costs the screen 50 ms a pass while people
 * move, but a counter that silently stops is worse: missing hours look like
 * empty ones. The minute log line says which one is running ("detector").
 */

export interface DetectResult {
  detections: Detection[];
  width: number;
  height: number;
  /** Time the detector itself took, ms (worker or page). */
  ms: number;
}

/** A frame's outcome: nothing moved (no detection ran), or what was found. */
export type FrameResult = { moved: false } | ({ moved: true } & DetectResult);

export interface CountingDetector {
  readonly where: 'worker' | 'page';
  /** Why the page is used instead of the worker. */
  readonly fallbackReason?: string;
  /** False once a worker has crashed or hung; the loop then loads a new detector. */
  isAlive(): boolean;
  /** A new camera stream: the next frame is a fresh motion baseline. */
  reset(): void;
  /** Motion check on this frame, then detection only if something moved. */
  process(video: HTMLVideoElement, params: DetectParams): Promise<FrameResult>;
}

/** Loading the model in the worker: WASM + model, normally ~1 s. */
const LOAD_TIMEOUT_MS = 30_000;
/** One pass is ~50 ms; anything near this means the worker is stuck. */
const DETECT_TIMEOUT_MS = 5_000;

/**
 * One worker for the whole renderer, kept across suspends like the page
 * detector's cached load: the counter stops and starts with every photo flow,
 * and reloading the runtime each time would miss the first second of each.
 */
let workerDetector: Promise<WorkerDetector> | null = null;
let pageDetector: Promise<PageDetector> | null = null;
let currentWorker: WorkerDetector | null = null;

export async function loadCountingDetector(tuning: FootfallTuning): Promise<CountingDetector> {
  try {
    workerDetector ??= WorkerDetector.start(tuning);
    return await workerDetector;
  } catch (error) {
    workerDetector = null;
    const reason = describe(error);
    pageDetector ??= PageDetector.start(tuning, reason);
    try {
      return await pageDetector;
    } catch (pageError) {
      pageDetector = null;
      throw pageError;
    }
  }
}

class WorkerDetector implements CountingDetector {
  readonly where = 'worker' as const;
  private alive = true;
  private nextId = 1;
  private readonly pending = new Map<
    number,
    { resolve: (r: FrameResult) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }
  >();

  private constructor(private readonly worker: Worker) {
    worker.addEventListener('message', (event: MessageEvent<DetectorResponse>) => {
      const message = event.data;
      if (message.type !== 'result') return;
      const job = this.pending.get(message.id);
      if (!job) return;
      this.pending.delete(message.id);
      clearTimeout(job.timer);
      if ('error' in message) job.reject(new Error(message.error));
      else if (!message.moved) job.resolve({ moved: false });
      else {
        const { detections, width, height, ms } = message;
        job.resolve({ moved: true, detections, width, height, ms });
      }
    });
    // A crashed worker: fail what is waiting, and let the next start build a new one.
    worker.addEventListener('error', () => this.fail('detector worker crashed'));
  }

  static start(tuning: FootfallTuning): Promise<WorkerDetector> {
    return new Promise((resolve, reject) => {
      let worker: Worker;
      try {
        // Classic, not module: MediaPipe loads its runtime with importScripts().
        worker = new Worker(new URL('./detector.worker.ts', import.meta.url), {
          type: 'classic',
          name: 'footfall-detector',
        });
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      const timer = setTimeout(() => {
        worker.terminate();
        reject(new Error('detector worker did not load in time'));
      }, LOAD_TIMEOUT_MS);
      const onMessage = (event: MessageEvent<DetectorResponse>): void => {
        const message = event.data;
        if (message.type === 'loaded') {
          cleanup();
          currentWorker = new WorkerDetector(worker);
          resolve(currentWorker);
        } else if (message.type === 'load-failed') {
          cleanup();
          worker.terminate();
          reject(new Error(message.message));
        }
      };
      const onError = (event: ErrorEvent): void => {
        cleanup();
        worker.terminate();
        reject(new Error(event.message || 'detector worker failed to start'));
      };
      const cleanup = (): void => {
        clearTimeout(timer);
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
      };
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);
      const load: DetectorRequest = { type: 'load', tuning };
      worker.postMessage(load);
    });
  }

  reset(): void {
    if (!this.alive) return;
    const request: DetectorRequest = { type: 'reset' };
    this.worker.postMessage(request);
  }

  async process(video: HTMLVideoElement, params: DetectParams): Promise<FrameResult> {
    if (!this.alive) throw new Error('detector worker is gone');
    // The full frame, unscaled. Asking createImageBitmap to shrink it moved the
    // scaling onto THIS thread (up to 79 ms, measured 2026-12-16) and saved the
    // worker nothing: its ~115 ms is the model, not the frame size.
    const bitmap = await createImageBitmap(video);
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('detector worker timed out'));
        // Stuck, not slow: start over with a fresh worker.
        this.fail('detector worker timed out');
      }, DETECT_TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer });
      const request: DetectorRequest = { type: 'frame', id, bitmap, params };
      this.worker.postMessage(request, [bitmap]);
    });
  }

  isAlive(): boolean {
    return this.alive;
  }

  private fail(reason: string): void {
    if (!this.alive) return;
    this.alive = false;
    for (const job of this.pending.values()) {
      clearTimeout(job.timer);
      job.reject(new Error(reason));
    }
    this.pending.clear();
    this.worker.terminate();
    if (workerDetector && this === currentWorker) workerDetector = null;
  }
}

class PageDetector implements CountingDetector {
  readonly where = 'page' as const;
  private readonly motion = new MotionGate();

  private constructor(
    private readonly detector: PersonDetector,
    readonly fallbackReason: string,
  ) {}

  static async start(tuning: FootfallTuning, reason: string): Promise<PageDetector> {
    const detector = new PersonDetector();
    await detector.load(tuning);
    return new PageDetector(detector, reason);
  }

  isAlive(): boolean {
    return true;
  }

  reset(): void {
    this.motion.reset();
  }

  process(video: HTMLVideoElement, params: DetectParams): Promise<FrameResult> {
    const frame = videoFrame(video);
    if (!this.motion.shouldDetect(frame)) return Promise.resolve({ moved: false });
    const started = performance.now();
    const result = this.detector.detectForCounting(
      frame,
      params.rotation,
      params.tuning,
      params.line,
      params.zoom,
    );
    return Promise.resolve({ moved: true, ...result, ms: performance.now() - started });
  }
}

function describe(error: unknown): string {
  return String(error instanceof Error ? error.message : error).slice(0, 200);
}
