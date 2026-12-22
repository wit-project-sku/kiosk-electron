/**
 * 실시간 가상 피팅 on the customer display (Monitor 2): the mirror.
 *
 * Mounted while main says a try-on is running, and it owns the camera for that
 * time. The visitor's camera is always the bottom layer; the AI video covers it
 * once the first frame is there, so a slow connection shows a mirror, not black.
 *
 * ── One paid stream per run ───────────────────────────────────────────
 * The stream effect asks main for a session only in `connecting`, and its cleanup
 * aborts the SDK. That is the whole teardown: leaving, the photo, the time limit
 * and an unmount all end the stream the same way. Main refuses a second session
 * for the same run and closes the first one again itself.
 */
import { useEffect, useRef, useState } from 'react';
import { connectLiveTryOn, type LiveStartResponse, type LiveTryOnSession } from 'tryiton-live';
import { useKioskCamera } from '@renderer/hooks/useKioskCamera';
import { useStandPosition } from '@renderer/hooks/useStandPosition';
import type { Lang } from '@renderer/lib/i18n';
import { TRYON_COUNTDOWN_SECONDS, TRYON_LIVE_SECONDS, TRYON_NOBODY_MS } from '@shared/config/tryon';
import { isOk } from '@shared/types/result';
import { canTakePhoto, type TryOnReport, type TryOnState } from '@shared/types/tryon';
import { tryOnErrorText, tryOnText } from './tryOnText';
import styles from './JejuTryOnDisplay.module.css';

interface Props {
  state: TryOnState;
  lang: Lang;
  /** The venue's camera mount. TryItOn gets the raw stream, so live needs 0 (제주). */
  rotation: 0 | 90 | 180 | 270;
}

const send = (report: TryOnReport): void => void window.api.tryOn.report(report);

export function JejuTryOnDisplay({ state, lang, rotation }: Props): JSX.Element {
  const { phase, runId, garmentId, mock } = state;

  const showCamera =
    phase === 'connecting' ||
    phase === 'live' ||
    phase === 'ended' ||
    phase === 'countdown' ||
    // After a failed stream the mirror stays only if a picture is still possible.
    (phase === 'error' && state.errorFrom === 'live' && canTakePhoto(state));
  const { videoRef, active, error: cameraError, capture } = useKioskCamera({
    deviceId: null,
    enabled: showCamera,
    rotation,
  });

  const waitingForCamera = phase === 'connecting' || phase === 'countdown';
  useEffect(() => {
    if (cameraError && waitingForCamera) send({ runId, kind: 'error', error: 'camera' });
  }, [cameraError, waitingForCamera, runId]);

  // ── The live stream ───────────────────────────────────────────────────
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [live, setLive] = useState<{ session: LiveTryOnSession; garmentId: string | null } | null>(null);
  const latest = useRef(state);
  latest.current = state;

  const streaming = phase === 'connecting' || phase === 'live' || phase === 'countdown';
  useEffect(() => {
    // `countdown` can follow `ended`: only a fresh run opens a stream.
    if (!streaming || !active || latest.current.phase !== 'connecting') return;
    const abort = new AbortController();
    let ticker: ReturnType<typeof setInterval> | null = null;
    const report = (r: TryOnReport): void => {
      if (!abort.signal.aborted) send(r);
    };

    void (async () => {
      const opened = await window.api.tryOn.openLive(runId);
      // Refused: main has already put the reason in the state.
      if (!isOk(opened) || abort.signal.aborted) return;

      if (opened.value.mock) {
        let left = TRYON_LIVE_SECONDS;
        report({ runId, kind: 'live', secondsLeft: left });
        ticker = setInterval(() => {
          left -= 1;
          report(left > 0 ? { runId, kind: 'live', secondsLeft: left } : { runId, kind: 'ended', by: 'time' });
        }, 1000);
        return;
      }

      const camera = videoRef.current?.srcObject;
      if (!(camera instanceof MediaStream)) {
        report({ runId, kind: 'error', error: 'camera' });
        return;
      }
      const session = await connectLiveTryOn(opened.value.start as LiveStartResponse, {
        camera,
        onStream: (video) => {
          if (!abort.signal.aborted) setStream(video);
        },
        // This window is never "looked away from", and an occluded one counts as hidden.
        endWhenHidden: false,
        onSecondsLeft: (secondsLeft) => report({ runId, kind: 'live', secondsLeft }),
        onEnd: ({ reason, error }) => {
          console.info('[tryon] live stream ended', { runId, reason, error: error?.message });
          setStream(null);
          setLive(null);
          if (reason === 'error') report({ runId, kind: 'error', error: 'failed' });
          else if (reason === 'out_of_credits') report({ runId, kind: 'error', error: 'no_credits' });
          else report({ runId, kind: 'ended', by: 'time' });
        },
        // Never restarts (0 attempts). It is here for `signal`, the SDK's one way to
        // give up while still connecting, which is what makes that attempt free.
        autoRestart: {
          getStart: () => Promise.reject(new Error('one session per run')),
          maxAttempts: 0,
          signal: abort.signal,
        },
      });
      if (abort.signal.aborted) return;
      setLive({ session, garmentId: latest.current.garmentId });
      report({ runId, kind: 'live', secondsLeft: TRYON_LIVE_SECONDS });
    })().catch((error: unknown) => {
      console.warn('[tryon] live stream failed', error);
      report({ runId, kind: 'error', error: 'failed' });
    });

    return () => {
      abort.abort();
      if (ticker) clearInterval(ticker);
      setStream(null);
      setLive(null);
    };
  }, [runId, streaming, active, videoRef]);

  useEffect(() => {
    if (!live || !garmentId || live.garmentId === garmentId) return;
    live.session
      .switchGarment(garmentId)
      .then(() => setLive((now) => (now?.session === live.session ? { ...now, garmentId } : now)))
      .catch((error: unknown) => console.warn('[tryon] outfit switch failed', error));
  }, [live, garmentId]);

  const aiVideoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (aiVideoRef.current) aiVideoRef.current.srcObject = stream;
  }, [stream]);

  // ── Nobody there: stop paying ─────────────────────────────────────────
  const stand = useStandPosition({ video: videoRef, enabled: phase === 'live' && active, rotation });
  const nobody = phase === 'live' && stand === 'none';
  useEffect(() => {
    if (!nobody) return;
    const timer = setTimeout(() => send({ runId, kind: 'ended', by: 'left' }), TRYON_NOBODY_MS);
    return () => clearTimeout(timer);
  }, [nobody, runId]);

  // ── 3 · 2 · 1 → the picture ───────────────────────────────────────────
  const [count, setCount] = useState(TRYON_COUNTDOWN_SECONDS);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const counting = phase === 'countdown' && active;
  const captureRef = useRef(capture);
  captureRef.current = capture;
  useEffect(() => {
    if (!counting) return;
    let left = TRYON_COUNTDOWN_SECONDS;
    setCount(left);
    const timer = setInterval(() => {
      left -= 1;
      if (left > 0) {
        setCount(left);
        return;
      }
      clearInterval(timer);
      const picture = captureRef.current();
      setSnapshot(picture);
      if (picture) void window.api.tryOn.submitPhoto(runId, picture);
      else send({ runId, kind: 'error', error: 'camera' });
    }, 1000);
    return () => clearInterval(timer);
  }, [counting, runId]);

  const quarter = rotation === 90 || rotation === 270;
  const showAi = stream !== null && (phase === 'live' || phase === 'countdown');
  const label = mock
    ? tryOnText('mock', lang)
    : phase === 'result'
      ? tryOnText('aiPhoto', lang)
      : showAi
        ? tryOnText('aiVideo', lang)
        : null;

  return (
    <div className={styles.root} data-phase={phase}>
      {showCamera && (
        <video
          ref={videoRef}
          className={`${styles.camera} ${quarter ? styles.cameraQuarter : ''}`}
          // Mirrored on screen only; the picture and the stream are not.
          style={{ transform: `${quarter ? 'translate(-50%, -50%) ' : ''}scaleX(-1) rotate(${rotation}deg)` }}
          autoPlay
          muted
          playsInline
        />
      )}
      <video ref={aiVideoRef} className={styles.ai} hidden={!showAi} autoPlay muted playsInline />

      {phase === 'generating' && snapshot && <img src={snapshot} alt="" className={styles.snapshot} />}
      {phase === 'result' && state.resultUrl && (
        <img src={state.resultUrl} alt="" className={styles.result} draggable={false} />
      )}

      {(phase === 'connecting' || phase === 'generating') && (
        <div className={styles.wait}>
          <div className={styles.spinner} />
          <p className={styles.waitTitle}>{tryOnText(phase, lang)}</p>
          <p className={styles.waitSub}>
            {tryOnText(phase === 'connecting' ? 'connectingSub' : 'generatingSub', lang)}
          </p>
        </div>
      )}
      {phase === 'live' && state.secondsLeft !== null && <div className={styles.seconds}>{state.secondsLeft}</div>}
      {counting && (
        <div key={count} className={styles.count}>
          {count}
        </div>
      )}
      {phase === 'ended' && (
        <div className={styles.message}>{tryOnText(state.endedBy === 'left' ? 'endedLeft' : 'endedTime', lang)}</div>
      )}
      {phase === 'error' && state.error && (
        <div className={styles.message}>{tryOnErrorText(state.error, lang)}</div>
      )}
      {label && <div className={styles.label}>{label}</div>}
    </div>
  );
}
