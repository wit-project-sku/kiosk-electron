import { useEffect, useRef, useState, type RefObject } from 'react';
import type { FootfallCrossing, FootfallRuntime, FootfallTuning } from '@shared/types/footfall';
import { FOOTFALL_REPORT_INTERVAL_MS } from '@shared/config/footfall';
import { isOk } from '@shared/types/result';
import { isCameraClaimed, onCameraClaimChanged } from '@renderer/lib/cameraLease';
import {
  cameraCandidates,
  isElgato,
  judgeOpenedCamera,
  type VideoInput,
} from '@renderer/lib/footfall/camera';
import { LineCrossingCounter } from '@renderer/lib/footfall/LineCrossingCounter';
import { MotionGate } from '@renderer/lib/footfall/MotionGate';
import { ObjectTracker } from '@renderer/lib/footfall/ObjectTracker';
import { frameRotation, tuningForFrame, uprightSize } from '@renderer/lib/footfall/orientation';
import { PersonDetector } from '@renderer/lib/footfall/PersonDetector';

/**
 * 유동인구 — the seeing half.
 *
 * Runs the whole vision pipeline for the touch-screen window: open the camera,
 * detect people, track them, count the ones that cross the line, and hand the
 * integers to main. It draws nothing, shows nothing and stores nothing. A
 * visitor has no way to tell it is running, which is the point: a counter that
 * announces itself changes the behaviour it is measuring.
 *
 * ── It only runs outside camera flows ──────────────────────────────────
 * Counting holds the camera only when nothing else wants it. It stops:
 *  · for the whole photo workflow, from 의상 선택 through generating and the
 *    result screen, and for the customer display's camera and a motion game.
 *    Main decides these (`runtime.active`).
 *  · whenever ANY camera flow claims a camera through lib/cameraLease:
 *    auto-shot, the self-test camera check, FillMe, useKioskCamera. In this window that
 *    stop is synchronous, before the claimer's getUserMedia runs.
 * It then waits for main's cool-down before it starts again.
 *
 * ── The Elgato, upright, uncropped ─────────────────────────────────────
 * It opens only the Elgato (lib/footfall/camera.ts), at its native mode. The 제주
 * Elgato is turned 90° left in Windows and arrives as an upright 1080×1920
 * portrait frame. This used to ask for 640×480, a landscape shape, and
 * Chromium met that by cropping the portrait frame to a band across its middle.
 * The counter was watching a strip of the walkway. The frame is turned in the
 * app only if the Windows rotation has been lost (orientation.ts).
 *
 * ── It is a guest on this machine ──────────────────────────────────────
 * It runs the detector a few times a second, not at frame rate, and skips it
 * completely while nothing in front of the camera moves. It halves its own rate
 * when a pass is slow.
 *
 * ── Failure is quiet ───────────────────────────────────────────────────
 * No camera, no model, no GPU, an unplugged cable: each ends with counting
 * off and the kiosk otherwise untouched.
 */

interface Options {
  /** Hidden element the camera stream is attached to. */
  video: RefObject<HTMLVideoElement | null>;
}

export type FootfallStatus = 'off' | 'loading' | 'counting' | 'suspended' | 'unavailable';

/**
 * Camera retry backoff. An unplugged camera must not turn into a
 * getUserMedia call every second for the rest of the week.
 */
const RETRY_DELAYS_MS = [2_000, 5_000, 15_000, 30_000, 60_000];

/**
 * Detector budget. If a pass costs more than this the machine is busy with
 * something that matters more (an AI generation, a 4K decode), so the loop
 * halves its own rate rather than competing.
 */
const SLOW_FRAME_MS = 60;
const MIN_FPS = 1;
/**
 * ...and the way back up. Without this, one busy stretch (an AI generation, a
 * content sync) would leave the counter at 1 fps for the rest of the day, and
 * the hours after it would quietly under-count.
 */
const FAST_FRAME_MS = 25;

export function useFootfallCounter({ video }: Options): FootfallStatus {
  const [status, setStatus] = useState<FootfallStatus>('off');
  const [runtime, setRuntime] = useState<FootfallRuntime | null>(null);
  const [claimed, setClaimed] = useState(isCameraClaimed);

  // Buffered crossings live in a ref, not state: they are produced by a timer
  // loop several times a second and must never cause a React render.
  const bufferRef = useRef<FootfallCrossing[]>([]);
  const activeMsRef = useRef(0);
  /** Stops the running loop's camera NOW. Set while a loop is running. */
  const releaseNowRef = useRef<(() => void) | null>(null);

  // ── What main wants us to do ─────────────────────────────────────────
  useEffect(() => {
    void window.api.footfall.getRuntime().then((result) => {
      if (isOk(result)) setRuntime(result.value);
    });
    return window.api.events.onFootfallRuntimeChanged(setRuntime);
  }, []);

  // ── A camera flow in this window wants the device ────────────────────
  // Released inside the claim call, not on the next render: the claimer's
  // getUserMedia runs right after claimCamera() returns.
  useEffect(
    () =>
      onCameraClaimChanged((isClaimed) => {
        if (isClaimed) releaseNowRef.current?.();
        setClaimed(isClaimed);
      }),
    [],
  );

  // ── The loop ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!runtime || !runtime.enabled) {
      setStatus('off');
      return;
    }
    if (!runtime.active || claimed) {
      setStatus('suspended');
      return;
    }

    let cancelled = false;
    // Captured now rather than read in the cleanup: by the time cleanup runs the
    // ref may already point at a different element (or at null), and clearing
    // the wrong element's srcObject would leave this stream attached to nothing
    // that can release it.
    const videoElement = video.current;
    let stream: MediaStream | null = null;
    let loopTimer: ReturnType<typeof setTimeout> | null = null;
    let reportTimer: ReturnType<typeof setInterval> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryIndex = 0;

    const detector = new PersonDetector();
    const tracker = new ObjectTracker();
    const counter = new LineCrossingCounter();
    const motion = new MotionGate();

    // Replaced once the camera is open and the frame's shape is known.
    let tuning: FootfallTuning = runtime.tuning;
    let warmupLeft = tuning.warmupFrames;
    let fps = tuning.targetFps;
    let lastTickAt = 0;

    const flushReport = (): void => {
      const crossings = bufferRef.current;
      const activeMs = activeMsRef.current;
      if (crossings.length === 0 && activeMs === 0) return;
      bufferRef.current = [];
      activeMsRef.current = 0;
      // Fire and forget. A failed report is a handful of counts, and blocking
      // the loop on IPC would be a far worse trade than losing them.
      void window.api.footfall.report({ crossings, activeMs });
    };

    /** Stop everything and give the camera back, synchronously. */
    const shutdown = (): void => {
      if (cancelled) return;
      cancelled = true;
      if (loopTimer) clearTimeout(loopTimer);
      if (reportTimer) clearInterval(reportTimer);
      if (retryTimer) clearTimeout(retryTimer);
      flushReport();
      // Releasing the device is the whole contract with the photo pipeline:
      // stopping the tracks is what actually hands the camera back, and it has
      // to happen here, synchronously, not on some later frame.
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
      if (videoElement) videoElement.srcObject = null;
    };
    releaseNowRef.current = shutdown;

    const tick = (): void => {
      if (cancelled) return;

      const started = performance.now();
      if (lastTickAt > 0) activeMsRef.current += started - lastTickAt;
      lastTickAt = started;

      try {
        processFrame(videoElement, {
          detector,
          tracker,
          counter,
          motion,
          runtime,
          tuning,
          skipWarmup: () => {
            if (warmupLeft <= 0) return false;
            warmupLeft -= 1;
            return true;
          },
          onCrossing: (direction) => {
            bufferRef.current.push({ direction, at: new Date().toISOString() });
          },
        });
      } catch {
        // A single bad frame (a stream that died between the readyState check
        // and the detect call) must not kill the loop.
      }

      const elapsed = performance.now() - started;
      if (elapsed > SLOW_FRAME_MS && fps > MIN_FPS) {
        fps = Math.max(MIN_FPS, fps / 2);
      } else if (elapsed < FAST_FRAME_MS && fps < tuning.targetFps) {
        // Climb back gently rather than in one jump, so a machine hovering at
        // the threshold does not oscillate between full rate and half rate.
        fps = Math.min(tuning.targetFps, fps * 1.25);
      }

      loopTimer = setTimeout(tick, Math.max(0, 1000 / fps - elapsed));
    };

    const startCamera = async (): Promise<void> => {
      setStatus('loading');
      try {
        const opened = await openCountingCamera(runtime.deviceId, () => cancelled);
        if (!opened) {
          if (cancelled) return;
          throw new Error('No Elgato camera');
        }
        stream = opened.stream;
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          stream = null;
          return;
        }

        if (!videoElement) throw new Error('No video element');
        videoElement.srcObject = stream;
        await videoElement.play();

        await detector.load(runtime.tuning);
        if (cancelled) return;

        // Now the frame's real shape is known: upright portrait on a 제주
        // kiosk, and a portrait frame needs a faster loop (orientation.ts).
        const rawW = videoElement.videoWidth;
        const rawH = videoElement.videoHeight;
        const rotation = frameRotation(rawW, rawH, runtime.orientation);
        const upright = uprightSize(rawW, rawH, rotation);
        tuning = tuningForFrame(runtime.tuning, upright.width, upright.height);
        warmupLeft = tuning.warmupFrames;
        fps = tuning.targetFps;
        if (rotation !== 0 && runtime.orientation.driver !== null) {
          console.warn(
            '[footfall] camera frame is landscape but Windows should rotate this camera; turning it in the app',
            { rawW, rawH, rotation },
          );
        }

        detector.resetClock();
        motion.reset();
        tracker.reset();
        counter.reset();

        void window.api.footfall.status({
          available: true,
          deviceId: opened.deviceId,
          label: opened.label,
          width: upright.width,
          height: upright.height,
          rotation,
        });
        retryIndex = 0;
        setStatus('counting');
        lastTickAt = 0;
        tick();
        reportTimer = setInterval(flushReport, FOOTFALL_REPORT_INTERVAL_MS);
      } catch {
        // The camera may well have opened and the MODEL have been what failed.
        // Letting that stream live would mean the next retry opens a second one
        // — and on Windows, the second open of a busy device is the one that
        // fails, so the retry would be guaranteed to fail too.
        stream?.getTracks().forEach((track) => track.stop());
        stream = null;
        if (videoElement) videoElement.srcObject = null;
        if (cancelled) return;
        setStatus('unavailable');
        void window.api.footfall.status({ available: false, deviceId: null });

        const delay = RETRY_DELAYS_MS[Math.min(retryIndex, RETRY_DELAYS_MS.length - 1)]!;
        retryIndex += 1;
        retryTimer = setTimeout(() => void startCamera(), delay);
      }
    };

    void startCamera();

    return () => {
      shutdown();
      if (releaseNowRef.current === shutdown) releaseNowRef.current = null;
    };
  }, [runtime, video, claimed]);

  // Last chance to keep the final few crossings when the window goes away.
  useEffect(() => {
    const handler = (): void => {
      if (bufferRef.current.length === 0 && activeMsRef.current === 0) return;
      void window.api.footfall.report({
        crossings: bufferRef.current,
        activeMs: activeMsRef.current,
      });
      bufferRef.current = [];
      activeMsRef.current = 0;
    };
    window.addEventListener('pagehide', handler);
    return () => window.removeEventListener('pagehide', handler);
  }, []);

  return status;
}

interface OpenedCamera {
  stream: MediaStream;
  deviceId: string;
  label: string;
}

async function listVideoInputs(): Promise<VideoInput[]> {
  return (await navigator.mediaDevices.enumerateDevices())
    .filter((d) => d.kind === 'videoinput')
    .map((d) => ({ deviceId: d.deviceId, label: d.label }));
}

/**
 * Open the Elgato, at its native mode, or nothing.
 *
 * Device only: no size, aspect or frame rate is requested. Any size request
 * is a shape, and a shape the camera's mode does not have is met by CROPPING.
 * The photo flow (useKioskCamera) and the motion game both learned this on the
 * 제주 Elgato. This is the same lesson. It also means the counter's
 * format is the photo flow's format, should the two ever overlap.
 *
 * Each opened track is judged by its own label and shape (lib/footfall/camera):
 * the ZED and the Arducam are closed at once and never tried again this round.
 */
async function openCountingCamera(
  hint: string | null,
  isCancelled: () => boolean,
): Promise<OpenedCamera | null> {
  const rejected = new Set<string>();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (isCancelled()) return null;
    const candidates = cameraCandidates(await listVideoInputs(), hint, rejected);
    const deviceId = candidates[0];
    if (!deviceId) return null;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: deviceId } },
        audio: false,
      });
    } catch {
      rejected.add(deviceId);
      continue;
    }
    const drop = (): void => stream.getTracks().forEach((t) => t.stop());
    if (isCancelled()) {
      drop();
      return null;
    }

    const track = stream.getVideoTracks()[0];
    const label = track?.label ?? '';
    const { width = 0, height = 0 } = track?.getSettings() ?? {};
    const verdict = judgeOpenedCamera(label, width, height);
    if (verdict === 'reject') {
      drop();
      rejected.add(deviceId);
      continue;
    }
    if (verdict === 'other') {
      // Opened blind (labels were empty), and it is not the Elgato. The open
      // has granted the labels; if an Elgato is attached, go to it.
      const elgatoPresent = (await listVideoInputs()).some(
        (d) => d.deviceId !== deviceId && !rejected.has(d.deviceId) && isElgato(d.label),
      );
      if (elgatoPresent) {
        drop();
        rejected.add(deviceId);
        continue;
      }
    }
    return { stream, deviceId, label };
  }
  return null;
}

interface FrameContext {
  detector: PersonDetector;
  tracker: ObjectTracker;
  counter: LineCrossingCounter;
  motion: MotionGate;
  runtime: FootfallRuntime;
  /** The runtime's tuning adjusted for this frame's shape (orientation.ts). */
  tuning: FootfallTuning;
  skipWarmup: () => boolean;
  onCrossing: (direction: FootfallCrossing['direction']) => void;
}

/** One pass of the pipeline. Extracted so the loop above stays readable. */
function processFrame(video: HTMLVideoElement | null, context: FrameContext): void {
  const { detector, tracker, counter, motion, runtime, tuning, skipWarmup, onCrossing } = context;
  if (!video || video.readyState < 2 || video.videoWidth === 0) return;
  if (!detector.isLoaded()) return;

  // Exposure is still settling; the detector hallucinates on the noise.
  if (skipWarmup()) return;

  // Nothing moved — the previous answer is still the right answer.
  if (!motion.shouldDetect(video)) return;

  // Per frame, not once: cheap, and it holds if the device's mode changes.
  const rotation = frameRotation(video.videoWidth, video.videoHeight, runtime.orientation);
  const { detections, width, height } = detector.detectForCounting(
    video,
    rotation,
    tuning,
    runtime.line,
  );
  const tracks = tracker.update(detections, {
    matchThreshold: tuning.matchThreshold,
    trackScoreThreshold: tuning.trackScoreThreshold,
    maxAge: tuning.maxTrackAge,
  });

  const crossings = counter.check(tracks, runtime.line, width, height, tuning.minTrackHits);
  for (const crossing of crossings) onCrossing(crossing.direction);
}
