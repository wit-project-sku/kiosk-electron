import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppSettings, DisplayState, ImageAsset } from '@shared/types/domain';
import type { KioskId, SupportedLanguage } from '@shared/types/kiosk';
import { isOk } from '@shared/types/result';
import { DEFAULT_SETTINGS } from '@shared/constants';
import { assetUrl, generatedUrl } from '@renderer/lib/media';
import { useKioskCamera } from '@renderer/hooks/useKioskCamera';
import { useHandGesture } from '@renderer/hooks/useHandGesture';
import { useStandPosition } from '@renderer/hooks/useStandPosition';
import { usePhotoWorkflow } from '@renderer/hooks/usePhotoWorkflow';
import { usePhotoStore } from '@renderer/store/photoStore';
import { trackEvent } from '@renderer/lib/analytics';
import { ui } from '@renderer/lib/uiText';
import { displayVideosFor } from '@renderer/assets/videos';
import { cameraIconUrl } from '@renderer/assets/icons/insadong/camera';
import { allScreenEntryUrls, clipsForPlayKey, clipsForScreen, heldStateCaption, initSubtitles, initVideoFiles, normalizeClipIndexKeys, siblingClipUrls } from '@renderer/lib/videoMap';
import { getCameraRotation, getKioskLocation, usesGestureCapture } from '@shared/config/kioskLocations';
import { PHOTO_COUNTDOWN_SECONDS } from '@shared/constants/photoOptions';
import type { WeatherPlayKey } from '@shared/config/weatherVideo';
import spinnerImg from '@renderer/assets/spinner.svg';
import { KioskArtboard } from '@layouts/components/KioskScreenImage';
import { JejuMotionDisplay } from '@layouts/jeju/games/motion/JejuMotionDisplay';
import { useMotionGameState } from '@layouts/jeju/games/motion/useMotionGameState';
import { OnAirDisplay } from '@layouts/lotte/onair/OnAirDisplay';
import { useOnAirState } from '@layouts/lotte/onair/useOnAirState';
import { Slideshow } from './components/Slideshow';
import { AiModelVideoWall } from './components/AiModelVideoWall';
import { ClipPrefetch } from './components/ClipPrefetch';
import { JejuCameraGuide } from './components/JejuCameraGuide';
import styles from './CustomerDisplay.module.css';

const ATTRACT_STATE: DisplayState = {
  mode: 'attract',
  assetIds: [],
  message: null,
  cameraDeviceId: null,
  countdown: null,
  resultFileName: null,
  resultLocked: false,
};

const GEN_WAIT_SECS = 60;

/**
 * 제주 손동작 게이트 — the safety nets under it.
 *
 * The gate exists so the visitor decides when the shutter starts, but a kiosk
 * that will not take a photo until it sees a hand is a kiosk that is broken
 * whenever it cannot see one: a camera the landmarker can't read, a visitor in
 * a wheelchair whose hands are out of frame, a child who doesn't understand the
 * pictogram, bright airport backlight. Every one of those ends in the countdown
 * starting anyway.
 *
 *  WAIT   — nothing seen while armed. Generous: this is the stretch where they
 *           are walking backwards and looking for their spot, and cutting it
 *           short is exactly the bad UX the gate was added to remove.
 *  BLIND  — detection could not start at all. Short, because there is nothing
 *           to wait FOR — just long enough for the briefing to be read and for
 *           them to get clear of the kiosk.
 */
const GESTURE_WAIT_FALLBACK_MS = 30_000;
const GESTURE_BLIND_FALLBACK_MS = 8_000;

/** 결제 전 블러 미리보기 위에 덮는 안내 문구(기부 학교 흐름). */
const LOCKED_RESULT_NOTICE = '기부를 완료해 주세요. 완료 후 사진을 다운로드할 수 있습니다.';

/**
 * Monitor 2 — borderless customer display.
 * Follows the photo workflow automatically via DisplayState from main process.
 */
export function CustomerDisplay(): JSX.Element {
  const [state, setState] = useState<DisplayState>(ATTRACT_STATE);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [library, setLibrary] = useState<ImageAsset[]>([]);

  // Current touch-screen + language drive which AI-model video plays here.
  const [kioskScreen, setKioskScreen] = useState<string>('home');
  // DB `buttons.id` of the tapped home tile (null for sub-states / idle) — lets a
  // top-level screen resolve its clip by button id instead of a screen→key guess.
  const [buttonId, setButtonId] = useState<number | null>(null);
  const [lang, setLang] = useState<SupportedLanguage>('ko');
  // Which kiosk this is (W004 → Osaek videos/subtitles). The display window
  // isn't bootstrap-hydrated, so fetch the config over IPC.
  const [kioskId, setKioskId] = useState<string | undefined>(undefined);
  // Set when the user taps the home weather box → the matching Weather_* clip
  // takes over the display; cleared when it finishes, back to the idle sequence.
  const [weatherKey, setWeatherKey] = useState<WeatherPlayKey | null>(null);
  // Bumped once the API subtitles + on-disk video list have loaded, so the clip
  // lookups below recompute against the freshly-populated (was-empty) maps.
  const [dataVersion, setDataVersion] = useState(0);

  // Countdown shown on the generating/waiting screen (counts 60 → 0).
  const [genCountdown, setGenCountdown] = useState(GEN_WAIT_SECS);
  // kdh test builds show the photo when it arrives, so there is nothing to count.
  const [showGenCount, setShowGenCount] = useState(true);
  const genTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    void window.api.display.getState().then((r) => isOk(r) && setState(r.value));
    void window.api.settings.get().then((r) => isOk(r) && setSettings(r.value));
    void window.api.language.get().then((r) => isOk(r) && setLang(r.value));
    void window.api.app.bootstrap().then((r) => {
      if (!isOk(r)) return;
      const id = r.value.kioskConfig.kioskId as KioskId;
      setKioskId(id);
      setShowGenCount(!r.value.kioskConfig.instantPhotoResult);
      // Freshly load, on every launch: (1) the real on-disk video file list,
      // THEN (2) this kiosk's subtitles. Order matters — initSubtitles drops any
      // entry whose video file isn't known, so the file list must be loaded
      // first. Needs the resolved kioskId so entries land in the right set.
      // Bump dataVersion afterwards so the clip lookups recompute.
      //
      // Entries come from main (SubtitleService, SQLite-cached): the CMS API,
      // or — on a 제주 kiosk whose CMS has no rows — the venue's VideoSubtitle
      // Google Sheet tab, read at runtime. Either way 제주 playKeys arrive in
      // raw sheet form (`Default-1`…`-10`, alias keys), so they are normalized
      // to the keys this app addresses before loading. Only when neither has
      // rows does the display fall back to the generic uncaptioned attract wall.
      void (async () => {
        const vr = await window.api.videos.list();
        if (isOk(vr) && vr.value) initVideoFiles(vr.value);
        const sr = await window.api.subtitles.get();
        const fromApi = isOk(sr) && sr.value ? sr.value : [];
        const entries = normalizeClipIndexKeys(fromApi, id);
        if (entries.length > 0) initSubtitles(entries, id);
        setDataVersion((v) => v + 1);
      })();
    });

    const offState = window.api.events.onDisplayStateChanged(setState);
    const offSettings = window.api.events.onSettingsChanged(setSettings);
    const offLang = window.api.events.onLanguageChanged(setLang);
    const offScreen = window.api.events.onKioskScreenChanged(({ screen, buttonId }) => {
      setKioskScreen(screen);
      setButtonId(buttonId);
    });
    const offWeatherVideo = window.api.events.onKioskWeatherVideo((key) => setWeatherKey(key));
    return () => {
      offState();
      offSettings();
      offLang();
      offScreen();
      offWeatherVideo();
    };
  }, []);

  // Full ordered clip list for the current screen (sheet order). The wall
  // auto-advances through them on completion (home cycles 기본화면_1…10) and
  // preloads the next clip for an instant, no-flash switch.
  // dataVersion is a dep so these recompute once subtitles/video files load.
  /* A state the sheet marks "no video" leaves the current clip playing (재생조건
     "영상 없음. 기존 영상 그대로 재생"), so the last resolved list is held — under
     that row's own caption. Same URLs, so the wall does not reload; it only
     swaps the text. An empty cell keeps the held clip's caption. */
  const heldClips = useRef<ReturnType<typeof clipsForScreen>>([]);
  const screenClips = useMemo(() => {
    const held = heldStateCaption(kioskScreen, lang, kioskId);
    if (held) {
      return heldClips.current.map((c) => ({
        ...c,
        subtitle: held.subtitle || c.subtitle,
        label: held.label || c.label,
      }));
    }
    const clips = clipsForScreen(kioskScreen, lang, kioskId, buttonId);
    heldClips.current = clips;
    return clips;
  }, [kioskScreen, buttonId, lang, kioskId, dataVersion]);
  /* The 60초 wait is the sheet's Photo_Creating rows (재생조건 "촬영버튼-> 60초대기"),
     i.e. the `photo_creating` stage. It asked for `photo`, which on 인사동 and
     제주 is the outfit-choice row — so the wait played "먼저 착용해보고 싶은
     스타일을 선택하세요". Every other layout maps both ids to Photo_Creating. */
  const genClips = useMemo(
    () => clipsForScreen('photo_creating', lang, kioskId),
    [lang, kioskId, dataVersion],
  );
  // The clip for the tapped weather condition. Empty when this kiosk's video
  // set doesn't bundle that Weather_* file — then the tap is simply ignored and
  // the idle sequence keeps playing, rather than cutting to an unrelated clip.
  const weatherClips = useMemo(
    () => (weatherKey ? clipsForPlayKey(weatherKey, lang, kioskId) : []),
    [weatherKey, lang, kioskId, dataVersion],
  );

  // Clip warming, so the wall's switch never starts from cold disk (the visible
  // "video changes a beat after the touch screen" delay — reported on 제주,
  // whose sheet gives every tab its own clip, so every tap is a real file
  // switch). Two tiers, both derived from the same screen map the wall resolves
  // through: the start of the current screen's one-tap neighbours, and every
  // screen's entry clip header-read. See ClipPrefetch for the mechanics.
  //
  // DEFERRED, never eager: warming that starts at the moment of the switch
  // competes with the ONE load that matters — the incoming clip — and made the
  // switch measurably worse on the 제주 kiosks. So the sibling tier waits until
  // the screen has sat still (the visitor is reading the page; the wall's load
  // is long done), and the broad tier waits until well after boot.
  const [settledScreen, setSettledScreen] = useState<string>('home');
  useEffect(() => {
    const timer = setTimeout(() => setSettledScreen(kioskScreen), 1500);
    return () => clearTimeout(timer);
  }, [kioskScreen]);
  const [warmAll, setWarmAll] = useState(false);
  useEffect(() => {
    if (dataVersion === 0) return;
    const timer = setTimeout(() => setWarmAll(true), 8000);
    return () => clearTimeout(timer);
  }, [dataVersion]);
  const prefetchAuto = useMemo(
    () => siblingClipUrls(settledScreen, lang, kioskId).slice(0, 4),
    [settledScreen, lang, kioskId, dataVersion],
  );
  const prefetchMeta = useMemo(
    () => (warmAll ? allScreenEntryUrls(lang, kioskId).slice(0, 32) : []),
    [warmAll, lang, kioskId, dataVersion],
  );

  // Navigating away cancels a playing weather clip — the new screen's own video
  // wins, otherwise the weather clip would keep overriding it.
  useEffect(() => {
    setWeatherKey(null);
  }, [kioskScreen]);

  // The tap resolved to nothing — the API names a Weather_* video this machine
  // doesn't have (see initVideoFiles/initSubtitles). Log it so a missing clip is
  // visible instead of the weather box just looking dead.
  useEffect(() => {
    if (weatherKey && weatherClips.length === 0) {
      console.warn('[display] no weather clip for key — video not bundled?', {
        key: weatherKey,
        kioskId,
      });
    }
  }, [weatherKey, weatherClips.length, kioskId]);
  // The PARK SUL NYEO brand logo belongs to the 인사동 kiosks (W001–W003) only —
  // every other venue (Osaek, Hwaseong, 제주, KADA) shows no brand mark on the
  // video wall.
  const kioskLayout = kioskId ? getKioskLocation(kioskId as KioskId).layout : null;
  const noBrandLogo = kioskLayout !== 'INSADONG' && kioskLayout !== 'NAM_INSADONG';
  // Generic-wall fallback for the active kiosk's video set (W004 → osaek): every
  // file in the folder, with no captions, shown when no subtitle entry resolved.
  //
  // Rendered through the SAME double-buffered wall as the real clips rather than
  // a plain <video>: the old VideoWall keyed its element on the src, so each
  // advance tore down and rebuilt the element and the screen went black while
  // the next file loaded. On a 1080x1920 kiosk reel that gap reads as the video
  // being stuck. Captions are empty strings, so the wall draws none.
  const displayVideos = useMemo(() => displayVideosFor(kioskId), [kioskId, dataVersion]);
  const displayClips = useMemo(
    () => displayVideos.map((url) => ({ url, subtitle: '', label: '', hanbok: false })),
    [displayVideos],
  );

  useEffect(() => {
    if (state.mode === 'generating') {
      setGenCountdown(GEN_WAIT_SECS);
      genTimerRef.current = setInterval(() => {
        setGenCountdown((prev) => {
          if (prev <= 1) {
            if (genTimerRef.current) clearInterval(genTimerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (genTimerRef.current) {
        clearInterval(genTimerRef.current);
        genTimerRef.current = null;
      }
    }
    return () => {
      if (genTimerRef.current) clearInterval(genTimerRef.current);
    };
  }, [state.mode]);

  useEffect(() => {
    if (state.assetIds.length === 0) {
      setLibrary([]);
      return;
    }
    void window.api.images.list(null).then((r) => {
      if (isOk(r)) setLibrary(r.value);
    });
  }, [state.assetIds]);

  const assets = library.filter((a) => state.assetIds.includes(a.id));

  // 제주 has its own camera screen (and the sideways camera mount that goes
  // with it); every other location draws the legacy screen further down.
  /* Not "is this 제주" but "does this kiosk shoot on a gesture" — the two were
     the same venue until 인사동 joined. See usesGestureCapture for why this
     MUST be the same predicate PhotoWorkflow arms the gate with. */
  const gestureScreen = kioskId
    ? usesGestureCapture(getKioskLocation(kioskId as KioskId).layout)
    : false;
  /** The venue's mount rotation — 90 on 제주, 0 (upright) everywhere else. */
  const cameraRotation = kioskId ? getCameraRotation(kioskId as KioskId) : 0;

  // ── 제주 모션 게임 ─────────────────────────────────────────────────────
  // The camera games run HERE, on the big screen, because that is the screen
  // the camera faces and the one a visitor standing back can actually see. The
  // touch window only chooses one and then acts as its remote.
  const motion = useMotionGameState();
  const onAir = useOnAirState();

  // Never both. A running motion game has the camera open for pose tracking,
  // and this window opening it a second time is exactly the failure
  // FootfallService exists to prevent — on Windows the second opener inherits
  // the first one's negotiated format.
  const cameraEnabled =
    (state.mode === 'camera' || state.mode === 'countdown') && motion.game === null;
  const {
    videoRef,
    capture,
    error: cameraError,
  } = useKioskCamera({
    deviceId: state.cameraDeviceId,
    enabled: cameraEnabled,
    rotation: cameraRotation,
  });

  const sessionId = usePhotoStore((s) => s.sessionId);
  const clothingKey = usePhotoStore((s) => s.clothingKey);
  const styleKey = usePhotoStore((s) => s.styleKey);

  // Main ends the capture and the touch screen says so. Never return silently
  // from here: the count would sit at 0 with the visitor still posing.
  const reportCaptureFailed = useCallback(
    (reason: string): void => {
      if (sessionId) void window.api.photo.captureFailed({ sessionId, reason });
    },
    [sessionId],
  );

  // The camera could not be opened, and the hook has stopped trying: say so now
  // rather than after counting down to a photo that cannot be taken.
  useEffect(() => {
    if (cameraEnabled && cameraError) reportCaptureFailed(cameraError);
  }, [cameraEnabled, cameraError, reportCaptureFailed]);

  const captureAndGenerate = useCallback(async () => {
    if (!sessionId || !clothingKey || !styleKey) {
      reportCaptureFailed('No outfit or capture mode was selected.');
      return;
    }
    const dataUrl = capture();
    if (!dataUrl) {
      reportCaptureFailed(cameraError ?? 'The camera gave no picture.');
      return;
    }
    const result = await window.api.photo.captureAndGenerate({ sessionId, dataUrl, clothingKey, styleKey });
    if (!isOk(result)) void trackEvent({ name: 'ai_request_failed', payload: { sessionId } });
  }, [sessionId, clothingKey, styleKey, capture, cameraError, reportCaptureFailed]);

  usePhotoWorkflow(() => {
    void captureAndGenerate();
  });

  // ── 제주 손동작 게이트 ─────────────────────────────────────────────────
  // This window owns the camera stream, so it is the only one that can see the
  // visitor's hand — the gate is therefore driven from here and merely recorded
  // in main. 'off' everywhere else, which makes every branch below inert.
  const gestureGate = usePhotoStore((s) => s.gestureGate);
  const gated = gestureGate !== 'off';

  const { gesture, status: gestureStatus } = useHandGesture({
    video: videoRef,
    enabled: gated && cameraEnabled,
  });

  // 제주 only: where is the visitor standing relative to the footprint arc?
  // Drives the green/red corner brackets on the guide. Null (no brackets) until
  // the pose model answers, and for good if it never does.
  const standCheck = useStandPosition({
    video: videoRef,
    enabled: cameraEnabled && gestureScreen,
    rotation: cameraRotation,
  });

  // Only the open palm starts the count, and only while the gate is still
  // waiting. A palm that stays up after the count is running matches nothing,
  // so a held pose does not fire an IPC call on every stable frame.
  useEffect(() => {
    if (gesture === 'open' && gestureGate === 'waiting') {
      void window.api.photo.beginCountdown();
    }
  }, [gesture, gestureGate]);

  // Fallback out of 'waiting' — see the constants for why each of these exists.
  // Re-armed when the detector's status changes, so the generous window is
  // measured from the moment it is actually watching, not from the button press.
  useEffect(() => {
    if (gestureGate !== 'waiting') return;
    const ms =
      gestureStatus === 'unavailable' ? GESTURE_BLIND_FALLBACK_MS : GESTURE_WAIT_FALLBACK_MS;
    const timer = setTimeout(() => void window.api.photo.beginCountdown(), ms);
    return () => clearTimeout(timer);
  }, [gestureGate, gestureStatus]);

  // A running motion game takes the WHOLE screen and every other branch below
  // is skipped. Returning early rather than layering it over the stage is
  // deliberate: the game owns the camera, and leaving the display's own camera
  // preview mounted underneath would be a second opener of the same device.
  if (motion.game) {
    return (
      <KioskArtboard>
        <JejuMotionDisplay game={motion.game} runId={motion.runId} />
      </KioskArtboard>
    );
  }

  // 롯데 On Air 시험 모드, from the count on. Only over the idle screen: a photo session wins.
  const onAirRunning = onAir.phase === 'countdown' || onAir.phase === 'live';
  if (onAirRunning && (state.mode === 'attract' || state.mode === 'idle') && kioskId) {
    return (
      <KioskArtboard>
        <OnAirDisplay state={onAir} kioskId={kioskId as KioskId} />
      </KioskArtboard>
    );
  }

  return (
    <KioskArtboard>
      <div className={styles.stage}>
      {/* ── Idle / attract ── */}
      {(state.mode === 'attract' || state.mode === 'idle') && (
        <>
          {/* A tapped weather clip takes over (played once, then onDone hands
              the display back to this screen's own sequence). Same element
              position + type as the idle wall, so React keeps the instance and
              the swap is the usual smooth double-buffered cut, not a remount. */}
          {weatherClips.length > 0 || screenClips.length > 0 ? (
            <AiModelVideoWall
              clips={weatherClips.length > 0 ? weatherClips : screenClips}
              hideLogo={noBrandLogo}
              playOnce={weatherClips.length > 0}
              onDone={() => setWeatherKey(null)}
              // Warm the likeliest next clip in the wall's idle back layer —
              // a right guess makes the tab switch an instant layer swap.
              preloadUrl={weatherClips.length > 0 ? null : prefetchAuto[0] ?? null}
            />
          ) : displayClips.length > 0 ? (
            <AiModelVideoWall clips={displayClips} hideLabel />
          ) : assets.length > 0 ? (
            <Slideshow assets={assets} intervalMs={settings.slideshowIntervalMs} />
          ) : (
            <div className={styles.attract}>
              <h1 className={styles.attractHeading}>{state.message ?? settings.businessName}</h1>
              <p className={styles.attractSub}>AI Photo Experience</p>
            </div>
          )}
          {/* Hidden. Only while idling/navigating — the camera and generating
              modes need the machine to themselves, and no screen changes
              arrive during them anyway. */}
          <ClipPrefetch auto={prefetchAuto} metadata={prefetchMeta} />
        </>
      )}

      {state.mode === 'slideshow' && assets.length > 0 && (
        <Slideshow assets={assets} intervalMs={settings.slideshowIntervalMs} />
      )}

      {state.mode === 'image' && assets[0] && (
        <img className={styles.media} src={assetUrl(assets[0])} alt="" />
      )}

      {state.mode === 'video' && assets[0] && (
        <video className={styles.media} src={assetUrl(assets[0])} autoPlay loop muted />
      )}

      {/* ── Camera / countdown ──
          제주 draws the gesture-gated guide (dark header, hand icon, footprint
          arc) over its sideways-mounted camera. It ran
          fleet-wide for a couple of days (2026-08-24 → 08-26) but the other
          venues' cameras are mounted upright and their design is the legacy
          screen below, so the per-location branch is back. */}
      {(state.mode === 'camera' || state.mode === 'countdown') && gestureScreen && (
        <JejuCameraGuide
          videoRef={videoRef}
          lang={lang}
          countdown={state.countdown}
          rotation={cameraRotation}
          gestureGate={gestureGate}
          detectionUnavailable={gestureStatus === 'unavailable'}
          standCheck={standCheck}
          onHandClick={() => {
            // Same rule as the palm: only a gate still waiting starts the count,
            // so a click mid-count or while held never restarts it at 10.
            if (gestureGate === 'waiting') void window.api.photo.beginCountdown();
          }}
        />
      )}

      {/* Legacy camera screen (Figma 4795:43166, 2160×3840 artboard) — every
          non-제주 location: numbered tips, dashed guide overlay, reference-pose
          boxes, disclaimer, branding. Ungated: the countdown was started by the
          capture button (see PhotoWorkflow.handleCapture), so the gesture
          branches above stay inert here ('off'). */}
      {(state.mode === 'camera' || state.mode === 'countdown') && !gestureScreen && (
        <div className={`${styles.cameraScreen} ${lang !== 'ko' ? styles.cameraScreenLong : ''}`}>
          {/* Top: title + numbered tips. Left '10' is static info; the badge on
              the right is the LIVE countdown. */}
          <div className={styles.camText}>
            <div className={styles.camTitleRow}>
              {/* In the visitor's language (Monitor 2 follows the touch screen's).
                  The '10' keeps its own colour, so the title is split around it. */}
              <p className={styles.camTitle}>
                {ui('camTitleBefore', lang) && <span className={styles.camTitleRest}>{ui('camTitleBefore', lang)}</span>}
                <span className={styles.camCount}>&apos;{PHOTO_COUNTDOWN_SECONDS}&apos;</span>
                <span className={styles.camTitleRest}>{ui('camTitleAfter', lang)}</span>
              </p>
              <div className={styles.camLiveCount}>{state.countdown ?? PHOTO_COUNTDOWN_SECONDS}</div>
            </div>
            <ol className={styles.camTips}>
              <li className={styles.camTip}>
                <span className={styles.camTipIconGap} aria-hidden />
                <span className={`${styles.camTipText} ${styles.camTipTextIcon}`}>{ui('camTipGlasses', lang)}</span>
              </li>
              <li className={styles.camTip}>
                <span className={styles.camTipText}>{ui('camTipCircle', lang)}</span>
              </li>
              <li className={styles.camTip}>
                <span className={styles.camTipText}>{ui('camTipOutside', lang)}</span>
              </li>
            </ol>
          </div>
          {cameraIconUrl('no-glasses') && (
            <img src={cameraIconUrl('no-glasses')} className={styles.camNoGlasses} alt="" draggable={false} />
          )}

          {/* Middle: live camera + dashed guide overlay */}
          <div className={styles.camFeedWrap}>
            <video ref={videoRef} className={styles.camFeed} muted playsInline />
            {cameraIconUrl('guide-overlay') && (
              <img src={cameraIconUrl('guide-overlay')} className={styles.camGuide} alt="" draggable={false} />
            )}
          </div>

          {/* Bottom: two reference-pose boxes */}
          {cameraIconUrl('pose-ref-left') && (
            <img src={cameraIconUrl('pose-ref-left')} className={styles.camRefLeft} alt="" draggable={false} />
          )}
          <div className={styles.camRefRight}>
            {cameraIconUrl('pose-ref-right-frame') && (
              <img src={cameraIconUrl('pose-ref-right-frame')} className={styles.camRefRightFrame} alt="" draggable={false} />
            )}
            {cameraIconUrl('pose-ref-right') && (
              <img src={cameraIconUrl('pose-ref-right')} className={styles.camRefRightImg} alt="" draggable={false} />
            )}
          </div>

          <p className={styles.camDisclaimer}>{ui('camDisclaimer', lang)}</p>
          <p className={styles.camBranding}>WIT GLOBAL &nbsp;x&nbsp; DIGICON</p>
        </div>
      )}

      {/* ── Generating / waiting ── */}
      {state.mode === 'generating' && (
        <div className={styles.genScreen}>
          {genClips.length > 0 ? (
            // Every Photo_Creating row, cycling (one loops natively): the sheet
            // lists three clips, each with its own subtitle, for the wait.
            <AiModelVideoWall key="gen" clips={genClips} hideLabel />
          ) : (
            displayVideos.length > 0 && (
              <video key={displayVideos[0]} className={styles.genVideo} autoPlay muted loop playsInline>
                <source src={displayVideos[0]} type="video/mp4" />
              </video>
            )
          )}

          {/* Top-right row: ambassador label + spinner-with-countdown, side by side. */}
          <div className={styles.genTopRow}>
            {genClips[0]?.label && <span className={styles.genLabel}>{genClips[0].label}</span>}
            <div className={styles.genCountWrap}>
              <img className={styles.genSpinnerImg} src={spinnerImg} alt="" draggable={false} />
              {/* 제주 holds this screen past 0 while the visitor finishes
                  틀린그림찾기 (photo:deferResultDisplay). A frozen '0' reads as a
                  hung kiosk, so the number drops out and the spinner alone
                  carries "still working" for the rest of the wait. */}
              {showGenCount && genCountdown > 0 && <span className={styles.genSpinnerNum}>{genCountdown}</span>}
            </div>
          </div>
        </div>
      )}

      {/* ── Result ──
          resultLocked(기부 학교 흐름, 결제 전) → 블러 + 안내 문구.
          결제 완료 시 revealResult 가 잠금을 풀어 선명하게 보인다. */}
      {state.mode === 'result' && state.resultFileName && (
        <>
          <img
            className={`${styles.media}${state.resultLocked ? ` ${styles.mediaLocked}` : ''}`}
            src={generatedUrl(state.resultFileName)}
            alt="Generated result"
          />
          {state.resultLocked && (
            <div className={styles.lockedNotice}>
              <p className={styles.lockedNoticeText}>{LOCKED_RESULT_NOTICE}</p>
            </div>
          )}
        </>
      )}
      </div>
    </KioskArtboard>
  );
}
