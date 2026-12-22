/**
 * Watches the 제주 capture feed for WHERE the visitor is standing and reports a
 * {@link StandCheck} — the green/red corner brackets on JejuCameraGuide.
 *
 * Reuses the motion games' pipeline rather than growing a third copy of it:
 *   · FrameSource turns the frame upright (a pose model finds nobody in a
 *     sideways frame) and scales it down;
 *   · PoseTracker's landmarker is the module-level singleton the games already
 *     keep resident, so this costs no extra model load after the first game or
 *     capture of the day;
 *   · nextFrameStamp is the shared monotonic clock that landmarker requires.
 *
 * Runs alongside useHandGesture (a different model, its own clock), at a slower
 * cadence — placement changes at walking speed, not gesture speed.
 *
 * ── Failure is not an error ───────────────────────────────────────────
 * If the model will not load, `check` stays null and the guide simply draws no
 * brackets — exactly the screen it was before this existed.
 *
 * Nothing is retained: one working canvas, overwritten each pass.
 */
import { useEffect, useState, type RefObject } from 'react';
import { FrameSource, type CanvasRotation } from '@layouts/components/handTracking/FrameSource';
import { PoseTracker } from '@layouts/jeju/games/motion/PoseTracker';
import { classifyStand, StandStabilizer, type StandCheck } from '@renderer/lib/standPosition';

interface Options {
  video: RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  /** The venue's cameraRotation — the same value the preview is turned by. */
  rotation: CanvasRotation;
}

/** ~7 passes a second: enough for the brackets to feel live, light on a shared GPU. */
const DETECT_INTERVAL_MS = 140;

export function useStandPosition({ video, enabled, rotation }: Options): StandCheck | null {
  const [check, setCheck] = useState<StandCheck | null>(null);

  useEffect(() => {
    if (!enabled) {
      setCheck(null);
      return;
    }

    let cancelled = false;
    let frameHandle: number | null = null;
    let lastDetectAt = 0;
    const frames = new FrameSource();
    const tracker = new PoseTracker();
    const stabilizer = new StandStabilizer();

    const pump = (): void => {
      if (cancelled) return;
      frameHandle = requestAnimationFrame(pump);

      const element = video.current;
      if (!tracker.ready || !element) return;

      const now = performance.now();
      if (now - lastDetectAt < DETECT_INTERVAL_MS) return;
      lastDetectAt = now;

      const canvas = frames.draw(element, rotation);
      if (!canvas) return;

      try {
        // Upright already; mirror x so the numbers match the mirrored feed.
        const poses = tracker
          .detect(canvas)
          .map((p) => p.landmarks.map((lm) => ({ x: 1 - lm.x, y: lm.y, visibility: lm.visibility })));
        const next = stabilizer.push(classifyStand(poses));
        setCheck((prev) => (prev === next ? prev : next));
      } catch (error) {
        // One bad frame (stream restart, resize mid-detect) must not end the loop.
        console.warn('[stand] frame detection failed', error);
      }
    };

    void tracker
      .load()
      .then(() => {
        if (!cancelled) pump();
      })
      .catch((error) => {
        console.warn('[stand] pose model unavailable — no placement guide', error);
      });

    return () => {
      cancelled = true;
      if (frameHandle !== null) cancelAnimationFrame(frameHandle);
      frames.dispose();
      stabilizer.reset();
    };
  }, [enabled, video, rotation]);

  return check;
}
