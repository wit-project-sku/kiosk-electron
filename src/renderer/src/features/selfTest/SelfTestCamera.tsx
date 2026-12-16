import { useEffect, useRef, useState } from 'react';
import { isOk } from '@shared/types/result';
import { DEFAULT_FOOTFALL_TUNING } from '@shared/config/footfall';
import type { FootfallTuning } from '@shared/types/footfall';
import type { SelfTestCameraOutcome, SelfTestCameraPlan } from '@shared/types/selfTest';
import { useKioskCamera } from '@renderer/hooks/useKioskCamera';
import { ACTIVITY_EVENTS } from '@renderer/hooks/useInactivityReset';
import { PersonDetector } from '@renderer/lib/footfall/PersonDetector';
import { pickAutoShot } from '@renderer/lib/autoShotPick';
import { useKioskStore } from '@renderer/store/kioskStore';
import { usePhotoStore } from '@renderer/store/photoStore';
import { useOutfitStore } from '@renderer/store/outfitStore';
import { useBackgroundStore } from '@renderer/store/backgroundStore';

/** How often to ask main whether the boot self-test wants a frame. */
const ASK_EVERY_MS = 10_000;
const CAMERA_OPEN_TIMEOUT_MS = 10_000;
const WARMUP_MS = 1_500;
const PERSON_FRAMES = 3;
const PERSON_FRAME_GAP_MS = 500;
/** Same presence rule as 자동 촬영: anyone the detector sees, however far, means no frame. */
const PRESENCE_TUNING: FootfallTuning = { ...DEFAULT_FOOTFALL_TUNING, minBoxAreaRatio: 0 };
const PRESENCE_SCORE = DEFAULT_FOOTFALL_TUNING.trackScoreThreshold;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 자동 점검's camera half — headless, in the touch-screen window (App.tsx), the
 * same way as AutoShotCamera: when main's boot self-test asks for a frame and
 * the kiosk is idle (home, no photo flow, untouched), open the real camera,
 * make sure NOBODY is in front of it, capture one frame and hand it to main.
 * Main sends it to Digicon and throws the result away — nothing is saved,
 * uploaded or counted. Someone in front → wait and retry; still occupied when
 * main's give-up time passes → SKIPPED. Nothing is shown on either screen.
 */
export function SelfTestCamera(): JSX.Element {
  const [cameraRotation, setCameraRotation] = useState<0 | 90 | 180 | 270 | null>(null);
  const { videoRef, active, capture } = useKioskCamera({
    deviceId: null,
    enabled: cameraRotation !== null,
    rotation: cameraRotation ?? 0,
  });
  const activeRef = useRef(false);
  activeRef.current = active;
  const captureRef = useRef(capture);
  captureRef.current = capture;
  const lastActivityRef = useRef(Date.now());
  const detectorRef = useRef<PersonDetector | null>(null);

  useEffect(() => {
    const touched = (): void => {
      lastActivityRef.current = Date.now();
    };
    for (const evt of ACTIVITY_EVENTS) window.addEventListener(evt, touched, { passive: true });
    return () => {
      for (const evt of ACTIVITY_EVENTS) window.removeEventListener(evt, touched);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    let wantedSince: number | null = null;

    const idle = (plan: SelfTestCameraPlan): boolean =>
      Date.now() - lastActivityRef.current >= plan.idleMs &&
      useKioskStore.getState().screen === 'home' &&
      !usePhotoStore.getState().active;

    const send = async (outcome: SelfTestCameraOutcome): Promise<void> => {
      wantedSince = null;
      await window.api.selfTest.cameraResult(outcome);
    };

    /** One attempt. Returns true when an answer went to main. */
    const attempt = async (plan: SelfTestCameraPlan): Promise<boolean> => {
      const startedAt = Date.now();
      const stillIdle = (): boolean =>
        !cancelled && lastActivityRef.current < startedAt && idle(plan);
      try {
        setCameraRotation(plan.rotation);
        const openBy = Date.now() + CAMERA_OPEN_TIMEOUT_MS;
        while (!activeRef.current && Date.now() < openBy && stillIdle()) await sleep(200);
        if (!stillIdle()) return false;
        if (!activeRef.current) {
          await send({ kind: 'failed', message: '카메라가 열리지 않음' });
          return true;
        }
        await sleep(WARMUP_MS);
        const video = videoRef.current;
        if (!video || !stillIdle()) return false;
        if (!detectorRef.current) {
          const detector = new PersonDetector();
          await detector.load(PRESENCE_TUNING);
          detectorRef.current = detector;
        }
        for (let i = 0; i < PERSON_FRAMES; i += 1) {
          if (i > 0) await sleep(PERSON_FRAME_GAP_MS);
          if (!stillIdle()) return false;
          const people = detectorRef.current
            .detect(video, PRESENCE_TUNING)
            .filter((d) => d.confidence >= PRESENCE_SCORE);
          if (people.length > 0) return false; // never photograph anyone — try again later
        }
        const dataUrl = captureRef.current();
        const cameraMs = Date.now() - startedAt;
        const stream = video.srcObject instanceof MediaStream ? video.srcObject : null;
        const cameraLabel = stream?.getVideoTracks()[0]?.label ?? '';
        setCameraRotation(null);
        if (!dataUrl) {
          await send({ kind: 'failed', message: '카메라 화면을 받지 못함' });
          return true;
        }
        const picked = pickAutoShot(
          useOutfitStore.getState().byCategory,
          useBackgroundStore.getState().backgrounds.map((b) => b.backgroundId),
        );
        await send({
          kind: 'captured',
          dataUrl,
          clothingKey: picked?.clothingKey ?? '',
          backgroundId: picked?.backgroundId ?? null,
          cameraMs,
          cameraLabel,
        });
        return true;
      } catch (error) {
        console.warn('[self-test] camera attempt failed', error);
        return false;
      } finally {
        setCameraRotation(null);
      }
    };

    const loop = async (): Promise<void> => {
      if (cancelled) return;
      const planned = await window.api.selfTest.cameraPlan();
      if (!isOk(planned) || !planned.value.wanted) {
        wantedSince = null;
        timer = window.setTimeout(() => void loop(), ASK_EVERY_MS);
        return;
      }
      const plan = planned.value;
      wantedSince ??= Date.now();
      if (Date.now() - wantedSince >= plan.giveUpAfterMs) {
        await send({ kind: 'skipped', message: '사람이 있거나 사용 중이라 카메라 점검 생략' });
      } else if (idle(plan) && (await attempt(plan))) {
        // answered
      } else {
        timer = window.setTimeout(() => void loop(), plan.retryEveryMs);
        return;
      }
      timer = window.setTimeout(() => void loop(), ASK_EVERY_MS);
    };
    timer = window.setTimeout(() => void loop(), ASK_EVERY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [videoRef]);

  // The camera stream needs an element that keeps decoding — one transparent pixel (see FootfallCounter).
  return (
    <video
      ref={videoRef}
      aria-hidden="true"
      muted
      playsInline
      style={{
        position: 'fixed',
        right: 0,
        bottom: 0,
        width: 1,
        height: 1,
        opacity: 0,
        pointerEvents: 'none',
        zIndex: -1,
      }}
    />
  );
}
