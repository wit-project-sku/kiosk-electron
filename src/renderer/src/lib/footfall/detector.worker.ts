/**
 * 유동인구 motion check and person detection, off the kiosk screen's thread.
 *
 * The detector runs on the CPU (see PersonDetector: the GPU delegate finds no
 * people). One pass is 50–100 ms. On the page's thread that is 50–100 ms in
 * which a touch waits and an animation skips, several times a second whenever
 * people walk past. The motion check copies every frame out of the video,
 * 15–25 ms on the page for a 720×1280 frame (measured 2026-12-16). Here both
 * cost a core of their own, and the screen never waits. The page only starts an
 * ImageBitmap of the frame and hands it over without a pixel copy.
 *
 * A CLASSIC worker on purpose: MediaPipe loads its WASM runtime with
 * `importScripts()`, which module workers do not have.
 *
 * See detectorProtocol.ts for the messages. Each bitmap is closed here.
 */
import { MotionGate } from './MotionGate';
import { PersonDetector } from './PersonDetector';
import type { DetectorRequest, DetectorResponse } from './detectorProtocol';

interface WorkerScope {
  onmessage: ((event: MessageEvent<DetectorRequest>) => void) | null;
  postMessage(message: DetectorResponse): void;
}

const scope = self as unknown as WorkerScope;
const detector = new PersonDetector();
const motion = new MotionGate();

scope.onmessage = (event) => {
  const message = event.data;

  if (message.type === 'load') {
    detector.load(message.tuning).then(
      () => scope.postMessage({ type: 'loaded' }),
      (error: unknown) => scope.postMessage({ type: 'load-failed', message: describe(error) }),
    );
    return;
  }

  if (message.type === 'reset') {
    motion.reset();
    return;
  }

  const { id, bitmap, params } = message;
  try {
    const frame = { image: bitmap, width: bitmap.width, height: bitmap.height };
    // Nothing moved: the previous answer is still the right answer.
    if (!motion.shouldDetect(frame)) {
      scope.postMessage({ type: 'result', id, moved: false });
      return;
    }
    const started = performance.now();
    const result = detector.detectForCounting(frame, params.rotation, params.tuning, params.line, params.zoom);
    scope.postMessage({ type: 'result', id, moved: true, ...result, ms: performance.now() - started });
  } catch (error) {
    scope.postMessage({ type: 'result', id, error: describe(error) });
  } finally {
    bitmap.close();
  }
};

function describe(error: unknown): string {
  return String(error instanceof Error ? error.message : error).slice(0, 200);
}
