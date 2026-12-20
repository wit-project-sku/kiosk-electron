/**
 * AI 손톱 건강분석 (screen `fillme`) — FillMe(주식회사 링커버스) 손톱분석을 키오스크
 * 안에서 직접 그린다. 웹뷰가 아니라 앱이 그리는 화면이다.
 *
 * 제주 · 롯데 · 혜화가 이 한 벌을 같이 쓴다. 지점마다 다른 화면 틀 · 색 · 음성 · 공유
 * 이미지는 각 지점의 JejuFillme · LotteFillme · HyehwaFillme 가 venue 로 넘긴다.
 *
 * 흐름(샘플 앱 kiosk.js 와 같은 순서·규칙, fillme-jeju-prototype 을 거쳐 옮겼다):
 *   시작 → 손톱 촬영(왼손·오른손 자동) → 정보 입력 → AI 분석 중 → 결과
 * 촬영 사진은 정보 입력 화면에서 동의하고 '다음으로' 를 누르기 전까지 기기 메모리에만
 * 있고 서버로 보내지 않는다.
 *
 * 2026-09-17: 샘플 앱에 있던 별도의 '개인정보 이용 동의' 화면(개인정보 · 민감정보
 * 두 체크박스)을 뺐다 — 요청에 따라. 동의는 정보 입력 화면의 한 줄
 * ("서비스 제공을 위해 이용자의 정보 수집을 동의합니다")로만 받는다.
 *
 * ── 시안과 달라진 곳 ───────────────────────────────────────────────────────
 *  · 틀: 시안의 LotteFrame(복제본) 대신 지점의 PageFrame 을 쓴다. 좌표계가 같아
 *    (2160×3840, 헤더 700, 레일 x50/y2043, 배너 y3267) 화면 본문은 손대지 않았다.
 *  · 홈/뒤로: 헤더와 레일의 홈은 키오스크 홈으로 나간다(다른 화면과 같다).
 *    화면 안의 '처음으로'만 이 기능의 첫 화면으로 돌아간다.
 *  · 무입력: 키오스크 전체 타이머(3분, useKioskController)와 별개로 이 화면이
 *    자기 타이머를 돌린다. 이 화면만 손 사진과 신체 정보를 들고 있어서, 전체
 *    타이머가 홈으로 돌리기 전에 먼저 그것들을 버려야 한다. 끝나면 홈으로 나간다.
 *  · 시안 도구(툴바·화면 바로가기·가짜 분석 응답 mock.ts)는 옮기지 않았다. 카메라
 *    데모 피드는 남겼다 — 손톱 카메라가 아직 안 달린 기기에서 화면을 확인할 때
 *    쓰고, config.ts 의 VITE_FILLME_CAMERA_MODE 로 켠다. 분석은 언제나 진짜다.
 *
 * ── 아직 남은 것 ─────────────────────────────────────────────────────────
 *  · 문구가 한국어뿐이다. 제주는 8개 언어를 쓰지만 동의·개인정보처리방침은 법적
 *    문구라 임의로 번역하지 않는다 — 번역본을 받아 Localization_Jeju 에 올리는
 *    것이 다음 단계다. copy.ts 머리말 참고.
 *  · 손 카메라는 Arducam 16MP 이고 회전 없이 달린다(0°). 이 화면 전용이다 —
 *    Elgato 는 사진촬영, ZED 2i 는 키·신체 치수 측정. config.ts 참고.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { FILLME_CONFIG, FILLME_CAMERA_MODE } from './config';
import {
  ApiError,
  analyzeGuest,
  needsRecapture,
  type AnalysisResult,
  type Hand,
  type Sex,
} from './api';
import { NailCamera } from './camera';
import { NailHandWatcher } from '@layouts/fillme/NailHandWatcher';
import { waitForNailShot, type NailShotDiag } from '@layouts/fillme/waitForNailShot';
import { handHintText } from '@layouts/fillme/handGateCopy';
import { useHandDiagEnabled } from '@layouts/fillme/HandGateDiag';
import type { HandGateHint } from '@layouts/fillme/handGate';
import { FIELD_ORDER, type ConsentKey, type FieldKey } from './copy';
import { useLang } from '@renderer/lib/i18n';
import { tx, tLines } from './text';
import { createShare, type ShareState } from './share';
import { renderResultImage } from './shareImage';
import { FillmeIntro } from './FillmeIntro';
import { FillmeCapture, type CapturePhase } from './FillmeCapture';
import { FillmeInfo, infoValid, type InfoValues } from './FillmeInfo';
import { FillmeAnalyzing } from './FillmeAnalyzing';
import { FillmeResult } from './FillmeResult';
import { Keypad } from './Keypad';
import { PolicySheet } from './PolicySheet';
import { IdleModal, Modal, type ModalAction } from './Modal';
import { speakKey, useVoiceIntro } from '@layouts/components/voice/intro';
import type { FillmeScreen, FillmeVenue } from './venue';
import styles from './FillmeFlow.module.css';

type Screen = FillmeScreen;

/** 촬영이 끝난 뒤 어디로 — 처음 촬영이면 정보 입력, 재촬영이면 곧바로 재분석. */
type After = 'info' | 'analyze';

interface Shot {
  blob: Blob;
  url: string;
}

type ModalState = { kind: 'recapture'; hands: Hand[] } | { kind: 'error'; error: ApiError } | null;

interface Props {
  controller: KioskController;
  /** 화면 틀 · 색 · 음성 · 공유 이미지 — 지점마다 다른 것은 모두 여기로 들어온다 (venue.ts). */
  venue: FillmeVenue;
}

const HANDS: Hand[] = ['left', 'right'];
const EMPTY_NUMS: Record<FieldKey, string> = { age: '', height: '', weight: '' };
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * 헤더 제목·설명. 지점의 다른 화면과 같은 자리(PageFrame 의 헤더)에 그려진다.
 */
/*
 * 화면 머리말 — [기능 이름, 그 화면의 설명 한 줄]. 둘 다 시트 KEY 다.
 *
 * 설명 줄은 시트의 Fillme_subtitle1~5 가 다섯 화면에 하나씩 대응한다. 순서가 화면
 * 순서와 다르다: 3 이 분석 중, 4 가 정보 입력이다.
 */
const TITLE_KEY = 'Fillme_title';
const SUBTITLE_KEY: Record<Screen, string> = {
  intro: 'Fillme_subtitle1',
  capture: 'Fillme_subtitle2',
  info: 'Fillme_subtitle4',
  analyzing: 'Fillme_subtitle3',
  result: 'Fillme_subtitle5',
};

export function FillmeFlow({ controller, venue }: Props): JSX.Element {
  const { Frame, voiceIntros, share: shareBrand, vars } = venue;
  const lang = useLang();
  const [screen, setScreen] = useState<Screen>('intro');
  const [phase, setPhase] = useState<CapturePhase>('loading');
  const [captureHands, setCaptureHands] = useState<Hand[]>(HANDS);
  const [currentHand, setCurrentHand] = useState<Hand>('left');
  const [count, setCount] = useState(0);
  const [flashKey, setFlashKey] = useState(0);
  const [shots, setShots] = useState<Record<Hand, Shot | null>>({ left: null, right: null });
  const [info, setInfo] = useState<InfoValues>({ nums: EMPTY_NUMS, sex: null, pregnant: null });
  /**
   * 정보 입력 화면 안의 동의 한 줄 (Figma 7212:66381 / 7334:54219). 이 흐름의 유일한
   * 동의다 — 체크해야 '다음으로' 가 열리고, 누르면 곧바로 분석을 시작한다.
   */
  const [infoAgreed, setInfoAgreed] = useState(false);
  const [keypad, setKeypad] = useState<FieldKey | null>(null);
  const [policy, setPolicy] = useState<ConsentKey | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [share, setShare] = useState<ShareState>({ status: 'off' });
  const [idleLeft, setIdleLeft] = useState<number | null>(null);
  useVoiceIntro(voiceIntros?.[screen] ?? null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraRef = useRef(new NailCamera(FILLME_CAMERA_MODE));
  /** 손톱 카메라에 손이 들어왔는지 보는 것 — 손 인식을 끈 설정이면 null(시간 촬영). */
  const watcherRef = useRef<NailHandWatcher | null>(null);
  const watcher = useCallback((): NailHandWatcher | null => {
    const gate = FILLME_CONFIG.handGate;
    if (!gate.enabled) return null;
    watcherRef.current ??= new NailHandWatcher({
      detectIntervalMs: gate.detectIntervalMs,
      minScore: gate.minScore,
      changeAssist: gate.changeAssist,
    });
    return watcherRef.current;
  }, []);
  /** 카메라와 손 판정을 같이 끈다. */
  const stopCamera = useCallback((): void => {
    cameraRef.current.stop();
    watcherRef.current?.stop();
  }, []);
  const [handHint, setHandHint] = useState<HandGateHint>('none');
  const [handDiag, setHandDiag] = useState<NailShotDiag | null>(null);
  const diagEnabled = useHandDiagEnabled();
  const diagRef = useRef(diagEnabled);
  diagRef.current = diagEnabled;
  /** 촬영 루프 세대 — 값이 바뀌면 진행 중이던 루프가 스스로 멈춘다. */
  const runRef = useRef(0);
  /** 분석 세대 — 늦게 도착한 응답이 새 세션의 화면을 덮어쓰지 못하게 한다. */
  const sessionRef = useRef(0);
  const shareRunRef = useRef(0);
  const shotsRef = useRef(shots);
  const infoRef = useRef(info);
  const afterRef = useRef<After>('info');
  const progressTimer = useRef<number | undefined>(undefined);
  const [pendingRun, setPendingRun] = useState(0);

  /** 분석 요청의 lang — analyze 의 정체성을 언어마다 바꾸지 않으려고 ref 로 읽는다. */
  const langRef = useRef(lang);

  shotsRef.current = shots;
  infoRef.current = info;
  langRef.current = lang;

  const goHome = useCallback((): void => controller.navigate('home', '홈'), [controller]);

  const stopProgress = useCallback(() => {
    window.clearInterval(progressTimer.current);
    progressTimer.current = undefined;
  }, []);

  const replaceShots = useCallback((next: Record<Hand, Shot | null>) => {
    for (const hand of HANDS) {
      const old = shotsRef.current[hand];
      if (old && old !== next[hand]) URL.revokeObjectURL(old.url);
    }
    shotsRef.current = next;
    setShots(next);
  }, []);

  const resetAll = useCallback(() => {
    runRef.current += 1;
    sessionRef.current += 1;
    stopCamera();
    stopProgress();
    replaceShots({ left: null, right: null });
    setInfo({ nums: EMPTY_NUMS, sex: null, pregnant: null });
    setInfoAgreed(false);
    setKeypad(null);
    setPolicy(null);
    setProgress(0);
    setResult(null);
    setModal(null);
    shareRunRef.current += 1;
    setShare({ status: 'off' });
    setIdleLeft(null);
    setScreen('intro');
  }, [replaceShots, stopProgress, stopCamera]);

  // ───────────────────────────────── 촬영
  const startCapture = useCallback(
    (hands: Hand[], after: After) => {
      const next = { ...shotsRef.current };
      hands.forEach((h) => {
        next[h] = null;
      });
      replaceShots(next);
      afterRef.current = after;
      setCaptureHands(HANDS.filter((h) => hands.includes(h)));
      setCurrentHand(hands[0] ?? 'left');
      setModal(null);
      setKeypad(null);
      setPhase('loading');
      setScreen('capture');
      runRef.current += 1;
      setPendingRun(runRef.current);
    },
    [replaceShots],
  );

  const analyze = useCallback(async () => {
    const session = sessionRef.current;
    stopCamera();
    setModal(null);
    setScreen('analyzing');
    stopProgress();
    setProgress(0);
    const started = performance.now();
    // 서버가 진행률을 주지 않는다 — 92%까지 점점 느리게 채우고, 응답이 오면 100으로.
    progressTimer.current = window.setInterval(() => {
      setProgress(92 * (1 - Math.exp(-(performance.now() - started) / 9000)));
    }, 120);

    const { nums, sex, pregnant } = infoRef.current;
    const m = Number(nums.height) / 100;
    try {
      const left = shotsRef.current.left?.blob;
      const right = shotsRef.current.right?.blob;
      // 시안은 두 장이 늘 있다고 보고 `as Blob` 으로 넘겼다. 재촬영 흐름에서 한 손만
      // 다시 찍다가 취소되면 실제로 빈 칸이 생길 수 있어, 여기서 오류로 돌린다.
      if (!left || !right) throw new ApiError('server', 'missing-shot');
      const results = await analyzeGuest(
        {
          age: Number(nums.age),
          sex: sex as Sex,
          bmi: Math.round((Number(nums.weight) / (m * m)) * 10) / 10,
          pregnant: sex === 'female' ? pregnant : null,
        },
        left,
        right,
        langRef.current,
      );
      if (session !== sessionRef.current) return;
      stopProgress();
      if (needsRecapture(results)) {
        const hands = HANDS.filter((h) => results.recapture.some((r) => String(r).startsWith(h)));
        const targets = hands.length ? hands : HANDS;
        // 모달(7334:84658)은 인식한 손톱 수를 그리지 않는다 — 운영에서 볼 수 있게 남긴다.
        console.warn('[fillme] recapture needed', {
          hands: targets,
          detected: results.detectedFingers,
        });
        setModal({ kind: 'recapture', hands: targets });
        return;
      }
      setProgress(100);
      await sleep(700);
      if (session !== sessionRef.current) return;
      setResult({ ...results, checkDate: results.checkDate ?? new Date().toISOString() });
      setScreen('result');
    } catch (e) {
      stopProgress();
      if (session !== sessionRef.current) return;
      const error = e instanceof ApiError ? e : new ApiError('server', String(e));
      // 모달(7334:84538)은 상태·코드 줄을 그리지 않는다 — 원인은 로그에 남긴다.
      console.error('[fillme] analysis failed', {
        kind: error.kind,
        status: error.status,
        code: error.code,
        error,
      });
      setModal({ kind: 'error', error });
    }
  }, [stopProgress, stopCamera]);

  // ───────────────────────────────── 결과 QR(휴대폰으로 받기)
  // 결과가 나오면 결과 이미지를 그려 admin-be 에 올리고, 돌려받은 주소를 QR 로 띄운다.
  const makeShare = useCallback(
    async (target: AnalysisResult) => {
      if (!FILLME_CONFIG.share.enabled) return;
      const run = ++shareRunRef.current;
      setShare({ status: 'loading' });
      try {
        const link = await createShare(await renderResultImage(target, lang, shareBrand));
        if (run === shareRunRef.current) setShare({ status: 'ready', link });
      } catch (e) {
        console.error('[fillme] share failed', e);
        if (run === shareRunRef.current) setShare({ status: 'error' });
      }
    },
    [lang, shareBrand],
  );

  useEffect(() => {
    if (result) void makeShare(result);
  }, [result, makeShare]);

  /** 준비 → 카운트다운 → 촬영 → 완료 표시를 손마다 반복한다(버튼 없음). */
  const runCapture = useCallback(
    async (run: number, hands: Hand[]) => {
      const cancelled = (): boolean => run !== runRef.current;
      const camera = cameraRef.current;
      for (const hand of hands) {
        if (shotsRef.current[hand]) continue;
        setCurrentHand(hand);
        camera.setDemoHand(hand);
        setPhase('prepare');
        setHandHint('none');
        // 손이 들어와 안정되면 카운트다운, 빠지면 멈추고 다시 기다린다. 손 인식을 못
        // 쓰면 예전처럼 시간으로 찍는다 — layouts/fillme/handGate.ts.
        const outcome = await waitForNailShot({
          hand,
          watcher: watcher(),
          config: FILLME_CONFIG.handGate,
          timing: {
            prepareMs: FILLME_CONFIG.prepareSeconds * 1000,
            countdownMs: FILLME_CONFIG.countdownSeconds * 1000,
          },
          cancelled,
          onView: (view) => {
            if (view.kind === 'countdown') {
              setCount(view.count);
              setPhase('countdown');
            } else if (view.kind === 'waiting') {
              setPhase('prepare');
              setHandHint(view.hint);
            }
          },
          onDiag: diagRef.current ? setHandDiag : undefined,
          verboseLog: diagRef.current,
        });
        if (outcome === 'cancelled' || cancelled()) return;
        setHandHint('none');

        setFlashKey((k) => k + 1);
        let blob: Blob;
        try {
          blob = await camera.capture(FILLME_CONFIG.maxImageBytes);
        } catch (e) {
          console.error('[fillme] capture failed', e);
          if (!cancelled()) setPhase('error');
          return;
        }
        if (cancelled()) return;
        replaceShots({ ...shotsRef.current, [hand]: { blob, url: URL.createObjectURL(blob) } });
        setPhase('done');
        await sleep(FILLME_CONFIG.shotDoneSeconds * 1000);
        if (cancelled()) return;
      }
      stopCamera();
      if (afterRef.current === 'analyze') void analyze();
      else setScreen('info');
    },
    [analyze, replaceShots, stopCamera, watcher],
  );

  const openCamera = useCallback(
    async (run: number, hands: Hand[]) => {
      setPhase('loading');
      try {
        const video = videoRef.current;
        if (!video) throw new Error('video-missing');
        await cameraRef.current.start(video);
        if (run !== runRef.current) return;
        watcher()?.start(video);
        void runCapture(run, hands);
      } catch (e) {
        console.error('[fillme] camera start failed', e);
        if (run === runRef.current) setPhase('error');
      }
    },
    [runCapture, watcher],
  );

  // 촬영 화면이 그려진 뒤(video 가 붙은 뒤) 카메라를 연다.
  useEffect(() => {
    if (!pendingRun || screen !== 'capture' || pendingRun !== runRef.current) return;
    void openCamera(pendingRun, captureHands);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingRun]);

  // ───────────────────────────────── 입력
  const setNum = (key: FieldKey, raw: string): void => {
    const value = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 3);
    setInfo((prev) => ({ ...prev, nums: { ...prev.nums, [key]: value } }));
  };

  const pressKey = (key: string): void => {
    if (!keypad) return;
    const current = info.nums[keypad];
    setNum(keypad, key === 'back' ? current.slice(0, -1) : current + key);
  };

  const nextField = (): void => {
    if (!keypad) return;
    // 개인정보: the speaker plays with the earphones, so say THAT it was entered, never what.
    if (info.nums[keypad]) speakKey('global.privacy.entered');
    const next = FIELD_ORDER[FIELD_ORDER.indexOf(keypad) + 1];
    setKeypad(next ?? null);
  };

  // ───────────────────────────────── 무입력
  // 입력을 받는 화면과 결과 화면에서만 센다. 모달을 띄운 채 자리를 떠나도 홈으로
  // 돌아가도록 모달이 있으면 센다.
  const idleLimit =
    screen === 'result'
      ? FILLME_CONFIG.resultIdleSeconds
      : screen === 'capture' || screen === 'info' || modal
        ? FILLME_CONFIG.idleSeconds
        : null;
  const idleActive = idleLimit != null;

  useEffect(() => {
    if (idleLimit == null) {
      setIdleLeft(null);
      return;
    }
    setIdleLeft(idleLimit);
    const timer = window.setInterval(() => {
      setIdleLeft((left) => (left == null ? null : left - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [idleActive, idleLimit, screen]);

  useEffect(() => {
    if (idleLeft == null || idleLeft > 0) return;
    // 사진·입력값을 먼저 버리고 홈으로. 언마운트 정리도 같은 일을 하지만, 버리는
    // 것이 이 타이머의 존재 이유라 순서를 코드에 드러내 둔다.
    resetAll();
    goHome();
  }, [idleLeft, resetAll, goHome]);

  const poke = (): void => setIdleLeft(idleLimit);

  // 화면을 떠날 때(홈·뒤로·전체 무입력 복귀 무엇이든) 카메라를 끄고 사진을 버린다.
  useEffect(
    () => () => {
      stopCamera();
      window.clearInterval(progressTimer.current);
      for (const hand of HANDS) {
        const shot = shotsRef.current[hand];
        if (shot) URL.revokeObjectURL(shot.url);
      }
    },
    [stopCamera],
  );

  // ───────────────────────────────── 화면
  /** 헤더·레일의 뒤로. 첫 화면에서는 키오스크 홈으로 나간다. */
  const back = (): void => {
    if (screen === 'info') startCapture(HANDS, 'info');
    else if (screen === 'intro') goHome();
    else resetAll();
  };

  const title = tx(TITLE_KEY, lang);
  const subtitle = tx(SUBTITLE_KEY[screen], lang);
  const shotUrls = { left: shots.left?.url ?? null, right: shots.right?.url ?? null };

  /* 모달의 막대: 이 화면이 처음으로 돌아가기까지 남은 시간 (모달이 떠 있으면 무입력
     타이머가 돈다 — idleLimit). */
  const modalTimeLeft = idleLeft != null && idleLimit ? idleLeft / idleLimit : 1;
  let modalView: JSX.Element | null = null;
  if (modal?.kind === 'recapture') {
    const hands = modal.hands;
    modalView = (
      <Modal
        art="retake"
        secondary="plain"
        timeLeft={modalTimeLeft}
        title={tx('Fillme_text047', lang)}
        /* 어느 손을 다시 찍어야 하는지는 시트 문장이 정한다 — 예전에는 손 이름을
           문장에 끼워 넣었지만 조사가 언어마다 달라 옮길 수가 없다. */
        body={tLines('Fillme_text048', lang).join('\n')}
        actions={[
          { label: tx('Fillme_text049', lang), onClick: resetAll },
          {
            label: tx('Fillme_text050', lang),
            primary: true,
            onClick: () => startCapture(hands, 'analyze'),
          },
        ]}
      />
    );
  } else if (modal?.kind === 'error') {
    const e = modal.error;
    const transient = e.kind === 'network' || e.kind === 'timeout';
    /* 시간 초과 056 · 네트워크 057 · 그 밖의 실패 046. */
    const body =
      e.kind === 'timeout'
        ? tLines('Fillme_text056', lang).join('\n')
        : e.kind === 'network'
          ? tLines('Fillme_text057', lang).join('\n')
          : tLines('Fillme_text046', lang).join('\n');
    const actions: ModalAction[] = [
      { label: tx('Fillme_text049', lang), onClick: resetAll },
      transient
        ? {
            label: tx('Fillme_text058', lang),
            primary: true,
            onClick: () => void analyze(),
          }
        : {
            label: tx('Fillme_text050', lang),
            primary: true,
            onClick: () => startCapture(HANDS, 'analyze'),
          },
    ];
    modalView = (
      <Modal
        art="alert"
        secondary="solid"
        timeLeft={modalTimeLeft}
        title={tx('Fillme_text045', lang)}
        body={body}
        actions={actions}
      />
    );
  }

  const showIdle = idleLeft != null && idleLeft <= FILLME_CONFIG.idleWarningSeconds && idleLeft > 0;

  useEffect(() => {
    if (screen === 'capture' && phase === 'countdown') speakKey(`num.${count}`);
  }, [screen, phase, count]);
  useEffect(() => {
    if (showIdle) speakKey('fillme.timeout.warn');
  }, [showIdle]);

  return (
    <Frame
      controller={controller}
      title={title}
      subtitle={subtitle}
      onBack={back}
      /* 본문이 y3267 을 넘지 않는 화면에만 배너가 들어간다 — 다른 제주 화면과 같은
         규칙. 정보 입력(본문 …2577, 시안 7212:66381) · 분석 중(카드 …2803, 7334:54793)
         · 결과(버튼 줄 …3037, 7334:83586) · 촬영(미리보기 …3135, 7334:84998)은
         2026-09-16 개편으로 배너가 들어왔다 — 이제 모든 화면에 들어간다. */
      showBanner
      /* 결과의 버튼 줄은 y3121 을 넘는다 — ♿ 에서 719 만큼 내리면 화면 밖으로 잘린다. */
      lowReachTight={screen === 'result'}
      /* 분석 중에는 떠날 수 없다: 홈 한 번에 이미 동의하고 보낸 사진 두 장이 버려진다. */
      navDisabled={screen === 'analyzing'}
    >
      <div
        className={styles.root}
        style={vars}
        /* 한국어가 아닌 일곱 언어만 고르는 CSS 의 손잡이 — 각 화면 스타일시트의
           `[data-lang]:not([data-lang='ko'])` 규칙. 한국어 화면은 그 규칙을 하나도
           받지 않는다. */
        data-lang={lang}
        onPointerDownCapture={poke}
        onKeyDownCapture={poke}
        onContextMenu={(e) => e.preventDefault()}
      >
        {screen === 'intro' && <FillmeIntro onStart={() => startCapture(HANDS, 'info')} />}
        {screen === 'capture' && (
          <FillmeCapture
            videoRef={videoRef}
            phase={phase}
            hands={captureHands}
            current={currentHand}
            shots={shotUrls}
            count={count}
            flashKey={flashKey}
            hint={handHintText(handHint, lang)}
            diag={diagEnabled ? handDiag : null}
            onRetryCamera={() => {
              runRef.current += 1;
              void openCamera(runRef.current, captureHands);
            }}
          />
        )}
        {screen === 'info' && (
          <FillmeInfo
            values={info}
            focused={keypad}
            agreed={infoAgreed}
            onFocusField={setKeypad}
            onSex={(sex) => {
              setKeypad(null);
              setInfo((prev) => ({
                ...prev,
                sex,
                pregnant: sex === 'female' ? prev.pregnant : null,
              }));
            }}
            onPregnant={(value) => setInfo((prev) => ({ ...prev, pregnant: value }))}
            onToggleAgree={() => {
              setKeypad(null);
              setInfoAgreed((prev) => !prev);
            }}
            /* 줄 안의 [개인보호정책] — 방침 전문을 연다. */
            onOpenPolicy={() => setPolicy('privacy')}
            onRetake={() => startCapture(HANDS, 'info')}
            /* 동의 화면을 거치지 않고 곧바로 분석한다 (2026-09-17, 파일 머리말). */
            onNext={() => {
              if (infoValid(info) && infoAgreed) {
                setKeypad(null);
                void analyze();
              }
            }}
          />
        )}
        {screen === 'analyzing' && <FillmeAnalyzing progress={progress} />}
        {screen === 'result' && result && (
          <FillmeResult
            result={result}
            share={share}
            onRetryShare={() => void makeShare(result)}
            onHome={resetAll}
          />
        )}

        {keypad && screen === 'info' && (
          <Keypad
            field={keypad}
            onKey={pressKey}
            onNext={nextField}
            onClose={() => setKeypad(null)}
          />
        )}
        {/* 읽기만 하는 창 (7334:54335) — 동의는 화면의 체크로만 받는다. */}
        {policy && <PolicySheet target={policy} onClose={() => setPolicy(null)} />}
        {modalView}
        {showIdle && (
          <IdleModal
            remaining={idleLeft ?? 0}
            total={FILLME_CONFIG.idleWarningSeconds}
            onContinue={poke}
            onReset={resetAll}
          />
        )}
      </div>
    </Frame>
  );
}
