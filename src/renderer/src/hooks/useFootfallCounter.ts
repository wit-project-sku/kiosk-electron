import { useEffect, useRef, useState, type RefObject } from 'react';
import type {
  FootfallCrossing,
  FootfallDiagnostics,
  FootfallRotation,
  FootfallRuntime,
  FootfallTuning,
} from '@shared/types/footfall';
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
import { ObjectTracker } from '@renderer/lib/footfall/ObjectTracker';
import {
  OrientationProbe,
  rotationCandidates,
  tuningForFrame,
  uprightSize,
} from '@renderer/lib/footfall/orientation';
import { loadCountingDetector, type CountingDetector } from '@renderer/lib/footfall/countingDetector';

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
 * app only where the frame shows people need it: a landscape frame where a
 * rotated camera was expected is tried both ways (orientation.ts).
 *
 * ── It explains itself ─────────────────────────────────────────────────
 * Once a minute it sends main a summary (camera, frames, movement, people seen,
 * tracks, crossings, errors) that lands in the kiosk log as "Footfall minute".
 *
 * ── It is a guest on this machine ──────────────────────────────────────
 * It runs the detector a few times a second, not at frame rate, and skips it
 * completely while nothing in front of the camera moves. Its rate follows what a
 * detector pass measurably costs on this machine (DETECT_SHARE below).
 *
 * ── Failure is quiet ───────────────────────────────────────────────────
 * No camera, no model, an unplugged cable: each ends with counting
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
 * Detector budget. The person detector runs on the CPU (PersonDetector: the
 * GPU delegate returns wrong answers), at ~50 ms a pass on an office PC. The
 * rate follows the MEASURED cost of a detecting frame: at most this share of
 * the renderer's time goes to detection. A busy machine (an AI generation, a
 * 4K decode) makes passes slower, and the rate drops with them; it climbs back
 * as they speed up.
 *
 * The old rule halved the rate whenever a pass took over 60 ms and only climbed
 * back under 25 ms. With CPU passes that pinned the counter at 1 fps, at which
 * a passer-by is seen once or twice, never the 3 times a count needs.
 */
const PAGE_DETECT_SHARE = 0.4;
/**
 * The same budget when the detector runs in its worker. That thread has a core
 * of its own and the screen does not wait for it, so it may work harder; half
 * its time still leaves the machine's other cores to everything else.
 */
const WORKER_DETECT_SHARE = 0.5;
/** Below this a passer-by is not seen often enough to count; slow down no further. */
const MIN_FPS = 3;
/**
 * The zoomed second pass (far passers-by) runs only while a whole detecting
 * frame costs less than this. On CPU it does not; the full pass alone is kept.
 */
const ZOOM_MAX_FRAME_MS = 45;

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

    let detector: CountingDetector | null = null;
    let reloading = false;

    // Replaced once the camera is open and the frame's shape is known.
    const state: CountingState = {
      pipelines: [],
      probe: new OrientationProbe([0]),
      tuning: runtime.tuning,
      warmupLeft: runtime.tuning.warmupFrames,
      fps: runtime.tuning.targetFps,
      diag: newDiagPeriod('', 0, 0),
      zoom: true,
      frameCostMs: null,
      detectTurn: 0,
    };
    let lastTickAt = 0;
    let deviceId = '';

    const takeDiagnostics = (force: boolean): FootfallDiagnostics | undefined => {
      const period = state.diag;
      const elapsed = performance.now() - period.startedAt;
      if (!force && elapsed < DIAG_INTERVAL_MS) return undefined;
      // A shutdown seconds after a start has nothing worth a log line.
      if (force && period.frames === 0 && period.errors === 0) return undefined;
      const decided = state.probe.decided();
      const diag: FootfallDiagnostics = {
        seconds: Math.round(elapsed / 1000),
        label: period.label,
        width: period.width,
        height: period.height,
        fps: state.fps,
        frames: period.frames,
        motionFrames: period.motionFrames,
        rotation: decided,
        ...(decided === null ? { probe: state.probe.evidence() } : {}),
        zoom: state.zoom,
        detector: detector?.where ?? 'loading',
        ...(detector?.fallbackReason ? { fallbackReason: detector.fallbackReason } : {}),
        mainMsMax: Math.round(period.mainMsMax),
        ...(state.frameCostMs !== null ? { detectMs: Math.round(state.frameCostMs) } : {}),
        perRotation: state.pipelines.map((p) => ({
          rotation: p.rotation,
          personFrames: p.stats.personFrames,
          maxPeople: p.stats.maxPeople,
          bestScore: p.stats.bestScore,
          confirmedTracks: p.stats.confirmed.size,
          crossings: p.stats.crossings,
        })),
        errors: period.errors,
        ...(period.lastError ? { lastError: period.lastError } : {}),
      };
      state.diag = newDiagPeriod(period.label, period.width, period.height);
      for (const p of state.pipelines) p.stats = newRotationStats();
      return diag;
    };

    const flushReport = (force = false): void => {
      const crossings = bufferRef.current;
      const activeMs = activeMsRef.current;
      const diag = takeDiagnostics(force);
      if (crossings.length === 0 && activeMs === 0 && !diag) return;
      bufferRef.current = [];
      activeMsRef.current = 0;
      // Fire and forget. A failed report is a handful of counts, and blocking
      // the loop on IPC would be a far worse trade than losing them.
      void window.api.footfall.report({ crossings, activeMs, ...(diag ? { diag } : {}) });
    };

    /** The probe has picked a turn: keep its crossings, drop the other pipelines. */
    const settle = (rotation: FootfallRotation, remember: boolean): void => {
      const winner = state.pipelines.find((p) => p.rotation === rotation);
      if (!winner) return;
      bufferRef.current.push(...winner.pending);
      for (const p of state.pipelines) p.pending = [];
      if (!remember) return;
      state.pipelines = [winner];
      state.tuning = winner.tuning;
      state.fps = Math.min(state.fps, winner.tuning.targetFps);
      decidedRotations.set(rotationKey(deviceId, state.diag.width, state.diag.height), rotation);
      const upright = uprightSize(state.diag.width, state.diag.height, rotation);
      // Main logs the new turn as "Footfall camera opened … rotation".
      void window.api.footfall.status({
        available: true,
        deviceId,
        label: state.diag.label,
        width: upright.width,
        height: upright.height,
        rotation,
      });
    };

    /** Stop everything and give the camera back, synchronously. */
    const shutdown = (): void => {
      if (cancelled) return;
      cancelled = true;
      if (loopTimer) clearTimeout(loopTimer);
      if (reportTimer) clearInterval(reportTimer);
      if (retryTimer) clearTimeout(retryTimer);
      // Stopped mid-probe (a photo flow began): keep the crossings of whichever
      // turn is ahead, if one clearly is. A tie keeps nothing rather than guess.
      if (state.probe.decided() === null) {
        const leader = state.probe.leader();
        if (leader !== null) settle(leader, false);
      }
      flushReport(true);
      // Releasing the device is the whole contract with the photo pipeline:
      // stopping the tracks is what actually hands the camera back, and it has
      // to happen here, synchronously, not on some later frame.
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
      if (videoElement) videoElement.srcObject = null;
    };
    releaseNowRef.current = shutdown;

    /** A worker that crashed or hung is replaced; counting pauses until then. */
    const replaceDeadDetector = (): void => {
      if (!detector || detector.isAlive() || reloading) return;
      detector = null;
      reloading = true;
      loadCountingDetector(runtime.tuning)
        .then((next) => {
          if (!cancelled) detector = next;
        })
        .catch((error: unknown) => {
          state.diag.errors += 1;
          state.diag.lastError = String(error instanceof Error ? error.message : error).slice(0, 200);
        })
        .finally(() => {
          reloading = false;
        });
    };

    const tick = async (): Promise<void> => {
      if (cancelled) return;

      const started = performance.now();
      if (lastTickAt > 0) activeMsRef.current += started - lastTickAt;
      lastTickAt = started;

      replaceDeadDetector();
      let detectMs: number | null = null;
      try {
        detectMs = await processFrame(
          videoElement,
          detector,
          runtime,
          state,
          settle,
          (crossing) => {
            bufferRef.current.push(crossing);
          },
          () => cancelled,
        );
      } catch (error) {
        // A single bad frame (a stream that died between the readyState check
        // and the detect call) must not kill the loop. Counted and logged in the
        // minute summary: a detector failing on EVERY frame looked exactly like
        // an empty walkway until it was.
        state.diag.errors += 1;
        state.diag.lastError = String(error instanceof Error ? error.message : error).slice(0, 200);
      }

      if (cancelled) return;
      const elapsed = performance.now() - started;
      if (detectMs !== null) {
        // Only detecting frames are measured: a frame the motion gate stopped
        // costs a millisecond and says nothing about what a pass costs. The
        // cost is the DETECTOR's time (in the worker, or on the page).
        const cost = state.frameCostMs === null ? detectMs : state.frameCostMs * 0.7 + detectMs * 0.3;
        state.frameCostMs = cost;
        if (state.zoom && cost > ZOOM_MAX_FRAME_MS) {
          // Two passes a frame cannot hold a counting rate here. Keep the full
          // pass, and measure again from scratch without the zoom.
          state.zoom = false;
          state.frameCostMs = null;
        }
        const share = detector?.where === 'page' ? PAGE_DETECT_SHARE : WORKER_DETECT_SHARE;
        const affordable = (share * 1000) / cost;
        state.fps = Math.max(MIN_FPS, Math.min(state.tuning.targetFps, affordable));
      }

      loopTimer = setTimeout(() => void tick(), Math.max(0, 1000 / state.fps - elapsed));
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

        detector = await loadCountingDetector(runtime.tuning);
        if (cancelled) return;

        // Now the frame's real shape is known. Upright portrait on a 제주 kiosk
        // needs a faster loop; a landscape frame where a rotated camera was
        // expected is ambiguous, and both turns are tried (orientation.ts).
        const rawW = videoElement.videoWidth;
        const rawH = videoElement.videoHeight;
        deviceId = opened.deviceId;
        const remembered = decidedRotations.get(rotationKey(deviceId, rawW, rawH));
        const candidates =
          remembered !== undefined
            ? [remembered]
            : rotationCandidates(rawW, rawH, runtime.orientation);
        state.probe = new OrientationProbe(candidates);
        state.pipelines = candidates.map((rotation) => {
          const upright = uprightSize(rawW, rawH, rotation);
          return {
            rotation,
            tuning: tuningForFrame(runtime.tuning, upright.width, upright.height),
            tracker: new ObjectTracker(),
            counter: new LineCrossingCounter(),
            pending: [],
            stats: newRotationStats(),
          };
        });
        // While probing, run at the faster of the candidates' rates.
        state.tuning = state.pipelines.reduce((a, p) =>
          p.tuning.targetFps > a.tuning.targetFps ? p : a,
        ).tuning;
        state.warmupLeft = state.tuning.warmupFrames;
        state.fps = state.tuning.targetFps;
        state.diag = newDiagPeriod(opened.label, rawW, rawH);
        // More than one candidate: the minute summary shows "rotation: deciding"
        // and the probe's points until one turn wins.

        // A new stream: the next frame is a fresh motion baseline.
        detector.reset();

        const first = candidates[0]!;
        const upright = uprightSize(rawW, rawH, first);
        void window.api.footfall.status({
          available: true,
          deviceId: opened.deviceId,
          label: opened.label,
          width: upright.width,
          height: upright.height,
          rotation: first,
        });
        retryIndex = 0;
        setStatus('counting');
        lastTickAt = 0;
        void tick();
        reportTimer = setInterval(() => flushReport(), FOOTFALL_REPORT_INTERVAL_MS);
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

/** One candidate turn of the frame, with its own tracker and counter. */
interface Pipeline {
  rotation: FootfallRotation;
  /** The runtime's tuning adjusted for this turn's upright shape (orientation.ts). */
  tuning: FootfallTuning;
  tracker: ObjectTracker;
  counter: LineCrossingCounter;
  /** Crossings held back while the probe has not picked a turn. */
  pending: FootfallCrossing[];
  stats: RotationStats;
}

interface RotationStats {
  personFrames: number;
  maxPeople: number;
  bestScore: number;
  confirmed: Set<number>;
  crossings: number;
}

interface DiagPeriod {
  startedAt: number;
  label: string;
  width: number;
  height: number;
  frames: number;
  motionFrames: number;
  errors: number;
  lastError?: string;
  /** Longest stretch the PAGE's thread spent on one counting frame, ms. */
  mainMsMax: number;
}

interface CountingState {
  pipelines: Pipeline[];
  probe: OrientationProbe;
  /** Loop-level tuning: rate and warm-up. */
  tuning: FootfallTuning;
  warmupLeft: number;
  fps: number;
  diag: DiagPeriod;
  /** Run the zoomed second pass. Turned off for good once a frame is too slow. */
  zoom: boolean;
  /** Smoothed cost of one detecting frame, ms. Null until measured. */
  frameCostMs: number | null;
  /** While probing: which candidate turn the next detecting frame runs. */
  detectTurn: number;
}

/** How often the pipeline's own summary goes to the kiosk log. */
const DIAG_INTERVAL_MS = 60_000;
/** Crossings one undecided turn may hold back. A probe never runs this long. */
const MAX_PENDING = 500;

/**
 * Turns already decided this session, by camera and raw frame size. A photo
 * flow stops and restarts the counter many times a day; the probe runs once.
 */
const decidedRotations = new Map<string, FootfallRotation>();
const rotationKey = (deviceId: string, w: number, h: number): string => `${deviceId}:${w}x${h}`;

const newRotationStats = (): RotationStats => ({
  personFrames: 0,
  maxPeople: 0,
  bestScore: 0,
  confirmed: new Set(),
  crossings: 0,
});

const newDiagPeriod = (label: string, width: number, height: number): DiagPeriod => ({
  startedAt: performance.now(),
  label,
  width,
  height,
  frames: 0,
  motionFrames: 0,
  errors: 0,
  mainMsMax: 0,
});

/**
 * One pass of the pipeline. Extracted so the loop above stays readable.
 *
 * @returns The detector's time for this frame, or null when no detection ran
 *   (not ready, warming up, nothing moved). The page's own share of the work
 *   (starting the frame copy, tracking) is recorded in `diag.mainMsMax`.
 */
async function processFrame(
  video: HTMLVideoElement | null,
  detector: CountingDetector | null,
  runtime: FootfallRuntime,
  state: CountingState,
  settle: (rotation: FootfallRotation, remember: boolean) => void,
  emit: (crossing: FootfallCrossing) => void,
  isCancelled: () => boolean,
): Promise<number | null> {
  if (!video || video.readyState < 2 || video.videoWidth === 0) return null;
  if (!detector) return null;
  let pageStarted = performance.now();
  state.diag.frames += 1;

  // Exposure is still settling; the detector hallucinates on the noise.
  if (state.warmupLeft > 0) {
    state.warmupLeft -= 1;
    return null;
  }

  const decided = state.probe.decided();
  // One detector pass per frame. While probing, the candidate turns take turns
  // on frames with movement: each keeps its own tracker, which simply sees
  // every other such frame.
  const pipeline = state.pipelines[state.detectTurn % state.pipelines.length]!;
  const { tuning } = pipeline;
  // Motion check, then detection only if something moved (in the worker).
  const pending = detector.process(video, {
    rotation: pipeline.rotation,
    tuning,
    line: runtime.line,
    zoom: state.zoom,
  });
  // Everything up to here ran on the page: for the worker, only starting the
  // frame copy. The wait below does not block the page.
  notePageTime(state, pageStarted);
  const outcome = await pending;
  pageStarted = performance.now();
  // Stopped while the worker was busy (a camera flow took the camera): this
  // frame's answer belongs to a session that has ended.
  if (isCancelled()) return null;
  // Nothing moved: the previous answer is still the right answer.
  if (!outcome.moved) return null;
  state.diag.motionFrames += 1;
  state.detectTurn += 1;
  const { detections, width, height, ms: detectMs } = outcome;

  const stats = pipeline.stats;
  let best = 0;
  for (const d of detections) best = Math.max(best, d.confidence);
  if (detections.length > 0) stats.personFrames += 1;
  stats.maxPeople = Math.max(stats.maxPeople, detections.length);
  stats.bestScore = Math.max(stats.bestScore, best);
  if (decided === null) state.probe.record(pipeline.rotation, best, tuning.trackScoreThreshold);

  const tracks = pipeline.tracker.update(detections, {
    matchThreshold: tuning.matchThreshold,
    trackScoreThreshold: tuning.trackScoreThreshold,
    maxAge: tuning.maxTrackAge,
  });
  for (const track of tracks) {
    if (track.hits >= tuning.minTrackHits && track.missedFrames === 0) stats.confirmed.add(track.id);
  }

  const crossings = pipeline.counter.check(tracks, runtime.line, width, height, tuning.minTrackHits);
  for (const crossing of crossings) {
    stats.crossings += 1;
    const entry: FootfallCrossing = { direction: crossing.direction, at: new Date().toISOString() };
    if (decided !== null) emit(entry);
    else if (pipeline.pending.length < MAX_PENDING) pipeline.pending.push(entry);
  }

  if (decided === null) {
    const now = state.probe.decided();
    if (now !== null) settle(now, true);
  }
  notePageTime(state, pageStarted);
  return detectMs;
}

function notePageTime(state: CountingState, since: number): void {
  state.diag.mainMsMax = Math.max(state.diag.mainMsMax, performance.now() - since);
}
