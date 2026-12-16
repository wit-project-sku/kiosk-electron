import type { ObjectDetector } from '@mediapipe/tasks-vision';
import type { FootfallLine, FootfallRotation, FootfallTuning } from '@shared/types/footfall';
import {
  MODEL_INPUT,
  filterPeople,
  mapZoomDetections,
  mergeDetections,
  zoomWindow,
  type Rect,
} from './farField';
import { uprightSize } from './orientation';
import type { Detection, FrameSource } from './types';

/** The page's video element as a frame source. */
export const videoFrame = (video: HTMLVideoElement): FrameSource => ({
  image: video,
  width: video.videoWidth,
  height: video.videoHeight,
});

type Ctx2D = OffscreenCanvasRenderingContext2D;

/**
 * Person detection for 유동인구 counting.
 *
 * ── Where the model comes from ─────────────────────────────────────────
 * The same place the 손동작 게이트's does: `resources/mediapipe/`, vendored into
 * the installer and served over `appres://`. Nothing is fetched at runtime — the
 * kiosks sit on networks we do not control, and a counter that silently stops
 * working when a CDN is unreachable is worse than no counter, because the
 * missing hours look like empty ones.
 *
 * ── Why EfficientDet-Lite0 and not YOLO ────────────────────────────────
 * The prototype this is ported from ran YOLOv8n through onnxruntime-web, which
 * meant a second WASM runtime, a second execution-provider story, and hand-
 * written NMS over 8400 anchors in JavaScript on every frame. This app already
 * ships the MediaPipe vision runtime for the gesture gate, so the detector here
 * is 4.6 MB of model on top of bytes that are already in the installer, with NMS
 * and letterboxing done inside the graph. Same COCO 'person' class, a fraction
 * of the surface area.
 */

/** Base path served by the appres:// protocol handler. */
const RUNTIME_BASE = 'appres://mediapipe';
const MODEL_FILE = 'efficientdet_lite0.tflite';
const MAX_RESULTS = 20;
/**
 * Long edge of the full-frame canvas when the frame has to be turned first.
 * Two model inputs' worth: enough that the graph's own downscale still has
 * the pixels it would have had from the raw frame.
 */
const FULL_LONG_EDGE = 640;

/**
 * One detector for the whole renderer, kept alive across suspends.
 *
 * Loading costs 9.5 MB of WASM plus the model — about a second on this hardware.
 * The counter suspends and resumes many times a day (every photo session), and
 * paying that on each resume would mean missing the first second of every
 * resumption. The promise, not the instance, is cached so two callers racing
 * share one load.
 */
let detectorPromise: Promise<ObjectDetector> | null = null;

/**
 * ── CPU, never GPU ─────────────────────────────────────────────────────
 * With the GPU delegate this model returns WRONG results in Electron's Chromium,
 * silently: on five photo-booth captures, each with a person filling the
 * frame, GPU found no person at all (one "bench 0.48"), and CPU found the
 * person in every one at 0.84–0.97. Measured 2026-12-16, Electron 34, both in
 * IMAGE and VIDEO mode. On the kiosks that meant every footfall hour read 0
 * and auto-shot's "nobody in front of the camera" check never saw anybody.
 * The hand and pose landmarkers are a different graph and are unaffected.
 *
 * CPU costs 50–115 ms per pass on a 16-core office PC (~115 ms in the counting
 * worker with the whole kiosk app running), and the same for a small crop as
 * for a full frame: the model always runs at 320×320. So the footfall counter
 * runs it in a worker thread (detector.worker.ts), one pass per frame, at a
 * rate set from the measured cost (useFootfallCounter).
 */
function loadDetector(tuning: FootfallTuning): Promise<ObjectDetector> {
  detectorPromise ??= (async () => {
    const { FilesetResolver, ObjectDetector: Detector } = await import('@mediapipe/tasks-vision');
    const fileset = await FilesetResolver.forVisionTasks(RUNTIME_BASE);
    return Detector.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: `${RUNTIME_BASE}/${MODEL_FILE}`, delegate: 'CPU' },
      runningMode: 'VIDEO',
      // The model knows 80 COCO classes and we care about exactly one. Filtering
      // inside the graph means the other 79 never cross into JavaScript.
      categoryAllowlist: ['person'],
      // Deliberately below the tracking threshold: weak boxes are what keep a
      // partially-occluded track alive (see ObjectTracker's double association).
      scoreThreshold: tuning.scoreThreshold,
      // Per pass. With distant passers-by now in range a busy concourse can
      // hold more than ten people, and a capped result list drops the weakest
      // boxes first — which are exactly the far ones.
      maxResults: MAX_RESULTS,
    });
  })().catch((error) => {
    // Clear the cache so a later resume retries instead of inheriting a rejected
    // promise for the rest of the day.
    detectorPromise = null;
    throw error;
  });
  return detectorPromise;
}

export class PersonDetector {
  private detector: ObjectDetector | null = null;
  /**
   * MediaPipe's VIDEO mode rejects a timestamp that is not strictly greater than
   * the last one, and `video.currentTime` repeats while a frame is held. The
   * loop therefore carries its own monotonic clock.
   */
  private lastTimestamp = 0;
  /** Working canvases for the turned full pass and the zoom pass; created lazily. */
  private readonly canvases: { full?: Ctx2D | null; zoom?: Ctx2D | null } = {};

  async load(tuning: FootfallTuning): Promise<void> {
    this.detector = await loadDetector(tuning);
  }

  isLoaded(): boolean {
    return this.detector !== null;
  }

  /**
   * Detect people in the current video frame.
   *
   * The video element is handed to MediaPipe directly rather than drawn to a
   * canvas first: the graph does its own letterbox-and-resize to the model's
   * 320×320, so an intermediate canvas would cost a copy and a readback to
   * produce the same pixels. Boxes come back in the video's own pixel space,
   * which is the space the tracker and the counting line both work in.
   */
  detect(video: HTMLVideoElement, tuning: FootfallTuning): Detection[] {
    if (!this.detector) return [];

    const result = this.detector.detectForVideo(video, this.nextTimestamp());
    const frameArea = video.videoWidth * video.videoHeight;
    if (frameArea === 0) return [];

    const detections: Detection[] = [];
    for (const detection of result.detections) {
      const box = detection.boundingBox;
      if (!box) continue;
      // Far-away people visible down a concourse are real, but they are not
      // passing THIS kiosk. Counting them adds a constant to every hour that
      // nobody downstream can subtract back out.
      if ((box.width * box.height) / frameArea < tuning.minBoxAreaRatio) continue;
      detections.push({
        bbox: [box.originX, box.originY, box.width, box.height],
        confidence: detection.categories[0]?.score ?? 0,
      });
    }
    return detections;
  }

  /**
   * Footfall's detection: the full frame plus a zoomed pass around the counting
   * line, merged. See `farField.ts` for why. The presence checks (AutoShot,
   * SelfTest) keep using `detect()`. They look at someone standing at the
   * kiosk, and the extra pass would buy them nothing.
   *
   * @param rotation Degrees clockwise that turn the raw frame upright
   *   (`orientation.ts`). 0 on a 제주 kiosk whose Windows rotation is in
   *   place. The model is trained on upright people, and the counting line
   *   only means "walked past" in an upright frame.
   * @param zoom Run the second, zoomed pass. Off when the machine cannot afford
   *   two passes a frame at a counting rate (useFootfallCounter decides).
   * @returns Boxes in UPRIGHT frame pixels, with that frame's size. The tracker
   *   and the line work in this space.
   */
  detectForCounting(
    frame: FrameSource,
    rotation: FootfallRotation,
    tuning: FootfallTuning,
    line: FootfallLine,
    zoom = true,
  ): { detections: Detection[]; width: number; height: number } {
    const { width, height } = uprightSize(frame.width, frame.height, rotation);
    if (!this.detector || width * height === 0) return { detections: [], width, height };

    // ── Full frame ──
    // Upright already: the video goes straight in, and the graph letterboxes it.
    // Turned: drawn upright at FULL_LONG_EDGE first. The model reduces it to
    // 320 anyway, so a larger canvas would only cost upload time.
    let full: Detection[];
    if (rotation === 0) {
      full = toDetections(this.detector.detectForVideo(frame.image, this.nextTimestamp()));
    } else {
      const scale = Math.min(1, FULL_LONG_EDGE / Math.max(width, height));
      const canvas = this.drawUpright('full', frame, rotation, { x: 0, y: 0, width, height }, scale);
      full = canvas
        ? toDetections(this.detector.detectForVideo(canvas, this.nextTimestamp())).map((d) =>
            unscale(d, scale),
          )
        : [];
    }

    // ── Zoomed band around the line ──
    let zoomed: Detection[] = [];
    const rect = zoom ? zoomWindow(line, width, height, tuning.zoomWidth) : null;
    if (rect) {
      // At most the model's input size: anything larger is thrown away by its
      // own resize after costing the upload.
      const scale = Math.min(1, MODEL_INPUT / Math.max(rect.width, rect.height));
      const canvas = this.drawUpright('zoom', frame, rotation, rect, scale);
      if (canvas) {
        // Same VIDEO-mode graph, next timestamp. Its letterbox-and-resize treats
        // the crop as one more frame. Nothing in the graph carries state between
        // frames that a different image could confuse.
        const result = this.detector.detectForVideo(canvas, this.nextTimestamp());
        zoomed = mapZoomDetections(toDetections(result), rect, scale, width, height);
      }
    }

    return {
      detections: filterPeople(mergeDetections(full, zoomed), width * height, tuning.minBoxAreaRatio),
      width,
      height,
    };
  }

  /**
   * Draw `region` of the UPRIGHT frame into a reusable canvas at `scale`.
   * A missing 2D context returns null, which only turns that pass off.
   */
  private drawUpright(
    slot: 'full' | 'zoom',
    frame: FrameSource,
    rotation: FootfallRotation,
    region: Rect,
    scale: number,
  ): OffscreenCanvas | null {
    let ctx = this.canvases[slot];
    if (ctx === undefined) {
      // OffscreenCanvas, not a <canvas>: there is no document in the worker.
      ctx = new OffscreenCanvas(1, 1).getContext('2d');
      this.canvases[slot] = ctx;
    }
    if (!ctx) return null;

    const canvas = ctx.canvas;
    const outW = Math.max(1, Math.round(region.width * scale));
    const outH = Math.max(1, Math.round(region.height * scale));
    if (canvas.width !== outW) canvas.width = outW;
    if (canvas.height !== outH) canvas.height = outH;

    if (rotation === 0) {
      ctx.drawImage(frame.image, region.x, region.y, region.width, region.height, 0, 0, outW, outH);
      return canvas;
    }

    // Map upright coordinates onto the raw frame: scale and offset to the region,
    // move to the upright frame's centre, turn, then draw the raw frame about
    // its own centre. The canvas clips everything outside the region.
    const vw = frame.width;
    const vh = frame.height;
    const { width: uw, height: uh } = uprightSize(vw, vh, rotation);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, outW, outH);
    ctx.scale(outW / region.width, outH / region.height);
    ctx.translate(-region.x, -region.y);
    ctx.translate(uw / 2, uh / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(frame.image, -vw / 2, -vh / 2, vw, vh);
    ctx.restore();
    return canvas;
  }

  /** VIDEO mode needs strictly increasing timestamps, across both passes. */
  private nextTimestamp(): number {
    const timestamp = Math.max(performance.now(), this.lastTimestamp + 1);
    this.lastTimestamp = timestamp;
    return timestamp;
  }

  /**
   * Reset the frame clock. Called when the stream restarts — the next timestamp
   * still has to be monotonic, but the gap should not be attributed to motion.
   */
  resetClock(): void {
    this.lastTimestamp = performance.now();
  }
}

function toDetections(result: ReturnType<ObjectDetector['detectForVideo']>): Detection[] {
  const detections: Detection[] = [];
  for (const detection of result.detections) {
    const box = detection.boundingBox;
    if (!box) continue;
    detections.push({
      bbox: [box.originX, box.originY, box.width, box.height],
      confidence: detection.categories[0]?.score ?? 0,
    });
  }
  return detections;
}

function unscale(detection: Detection, scale: number): Detection {
  const [x, y, w, h] = detection.bbox;
  return { bbox: [x / scale, y / scale, w / scale, h / scale], confidence: detection.confidence };
}
