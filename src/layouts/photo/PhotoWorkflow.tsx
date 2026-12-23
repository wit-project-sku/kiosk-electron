import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { WEB_EMBED_URLS } from '@shared/constants/webEmbeds';
import { getKioskLocation } from '@shared/config/kioskLocations';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { usePhotoWorkflow } from '@renderer/hooks/usePhotoWorkflow';
import { useSpotDiffRounds } from '@renderer/hooks/useSpotDiffRound';
import { usePhotoStore } from '@renderer/store/photoStore';
import { useKioskStore } from '@renderer/store/kioskStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { generatedUrl } from '@renderer/lib/media';
import { pick, useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import { localIso, recordMenuTouch, trackEvent } from '@renderer/lib/analytics';
import { photoModeTouch, resolveButton } from '@renderer/lib/buttonCatalog';
import { HanbokSelect, type CaptureMode } from './HanbokSelect';
import { PhotoFailedNotice } from './PhotoFailedNotice';
import { RichHanbokSelect } from './RichHanbokSelect';
import { JejuWaitingGames } from '../jeju/games/JejuWaitingGames';
import { usePhotoChrome } from './photoChrome';
import { OsanLeftNav } from '@layouts/osan/OsanLeftNav';
import { MARKET_SUBTITLE, RESULT_KADA, resultFromSheet } from './photoTexts';
import styles from './PhotoWorkflow.module.css';
import { VoiceIntro } from '@layouts/components/voice/intro';
import { VoiceToggle } from '@layouts/components/voice/VoiceToggle';
import { NavMenuButton } from '@layouts/components/navMenu/NavMenu';
import { LottePhotoMenu } from '@layouts/lotte/LottePhotoMenu';
import { BannerSlot } from '@layouts/components/BannerSlot';
import { ModeBar } from '@layouts/components/ModeBar';
import { BARRIER_FREE_KO_JEJU_LOTTE, barrierFreeTitle } from '@layouts/components/barrierFree';
import { modeBarVars } from '@layouts/jeju/lowReach';

/** 제주 voice guidance on the result page (the sheet's W008 row differs — no WIT Store). */
const VOICE_RESULT = ['hanbok.result'] as const;
/**
 * The plain result page (photo + save QR, no store). Named with the airport's
 * row because the shared `hanbok.result` line also invites the visitor to make
 * goods, which this page does not offer — 여객터미널 W009 draws it too now.
 */
const VOICE_RESULT_PLAIN = ['hanbok.result@W008'] as const;
/** 제주 venues whose finished photo is the plain image + save QR, not the store. */
const PLAIN_RESULT_KIOSKS: ReadonlySet<string> = new Set(['W008', 'W009']);

/** Where the 굿즈제작 button's QR points. */
const GOODS_URL = 'https://insarang.kr/';
/** Phone save page — the result image URL is appended. Matches the (working)
 *  Unity kiosk, which uses the Vercel host (netlify is the fallback mirror).
 *  Only the FALLBACK now: see saveQrUrl. */
const SAVE_BASE = 'https://withphoto.vercel.app/?imageUrl=';

/**
 * What the phone-pickup QR opens. The witteria upload (/api/photo-booth)
 * returns data.shareUrl — a pickup page with per-device save (iPhone share sheet,
 * Android download, an "open in browser" prompt inside KakaoTalk), deleted after
 * an hour — and the QR uses it directly, so the phone never goes through Vercel.
 * Only a response without shareUrl (the old photo.witmarket.net/api/images host)
 * falls back to withphoto.vercel.app/?imageUrl=. imageUrl itself keeps every
 * other job: the on-screen image and the 기부 hand-off.
 */
function saveQrUrl(shareUrl: string | null, imageUrl: string, lang: string): string {
  if (!shareUrl) return `${SAVE_BASE}${encodeURIComponent(imageUrl)}`;
  // The pickup page (every kiosk) opens in the visitor's kiosk language.
  return `${shareUrl}${shareUrl.includes('?') ? '&' : '?'}lang=${encodeURIComponent(lang)}`;
}

/**
 * AI 한복 photo workflow — Monitor 1 (touch kiosk).
 *
 * Phase map:
 *   clothing / style  → HanbokSelect (outfit selection, no popup)
 *   preview / countdown → camera-popup.png only (nothing else)
 *   generating        → camera popup; 제주 opens the 게임존 instead
 *   result            → WIT Store webview on the market kiosks (Monitor 2
 *                       shows the result image). 제주공항 shows the photo
 *                       itself, the same screen 인사동 uses where there is no
 *                       payment. 제주 still waits for the game — see the gate.
 */
export function PhotoWorkflow(): JSX.Element {
  const phase = usePhotoStore((s) => s.phase);
  // Identifies the photo session — also what the waiting game keys its puzzle
  // prefetch on, so a new visitor gets a new board.
  const sessionId = usePhotoStore((s) => s.sessionId);
  const errorMessage = usePhotoStore((s) => s.errorMessage);
  const resultFileName = usePhotoStore((s) => s.resultFileName);
  const resultUrl = usePhotoStore((s) => s.resultUrl);
  const resultShareUrl = usePhotoStore((s) => s.resultShareUrl);
  const reset = usePhotoStore((s) => s.reset);
  const kioskId = useKioskStore((s) => s.config.kioskId);
  const screen = useKioskStore((s) => s.screen);
  const lang = useLang();
  const hasPayment = getKioskLocation(kioskId).hasCardTerminal;
  const rotating = useRotatingBanner();
  const chrome = usePhotoChrome();
  const { isHwaseong, isJeju, isKada, isLotte, icon, Header, photoTitle, banner: chromeBanner } = chrome;
  /** Result page without 굿즈제작 (Save + Retake only) — see the button. */
  const noGoods = isKada || isJeju || isLotte;
  // The 위드마켓 rail's ♿ toggle (제주 · 롯데) — see the button for what it does
  // and does not affect on this screen.
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const toggleLowReach = useAccessibilityStore((s) => s.toggleLowReach);
  const accessibilityIcon =
    (lowReach ? icon('ico-accessibility-on') : undefined) ?? icon('ico-accessibility');
  // 위드마켓 result gate. `hasCardTerminal` alone is the wrong test:
  //  - 화성휴게소 W005's TL-3800 is for the 기부 (donation) app, not the store
  //  - 제주공항 W008 keeps its terminal for 기부 too, but the finished photo
  //    is the plain image + save QR, the same screen 인사동 draws where there
  //    is no payment. The home 위드마켓 card is inert there as well.
  //  - 여객터미널 W009 follows the airport (2026-11-10): no store on the result.
  // Only venues that pair the terminal WITH the store webview take this screen.
  const showsMarketResult =
    hasPayment && !isHwaseong && !isLotte && !PLAIN_RESULT_KIOSKS.has(kioskId);
  // Osan/Hwaseong have their own single promo banner; insadong rotates through several.
  const banner = chromeBanner ?? rotating;
  const [goodsQrOpen, setGoodsQrOpen] = useState(false);
  /* 롯데's 네비게이션 메뉴, opened from the result rail's "Menu" (LottePhotoMenu). */
  const [menuOpen, setMenuOpen] = useState(false);
  const [saveQrOpen, setSaveQrOpen] = useState(false);

  usePhotoWorkflow();

  // ── 제주 waiting game gate ──────────────────────────────────────────────
  // 제주 fills the AI wait with the 게임존 — a menu of games, see
  // jeju/games/JejuWaitingGames — instead of a static popup, and the
  // result is gated on the GAME, not on the clock: `GENERATING_MIN_MS` in
  // photo.handlers is a 60s floor, so the photo can land while someone is still
  // hunting. `gameDone` is what actually lets the result screen through.
  //
  // Off between 2026-08-24 and 2026-09-08 at the user's request, then restored
  // on the same one-flag switch the disable note described — it is genuinely the
  // whole thing. Everything downstream reads it: the puzzle prefetch below only
  // asks for rounds when it is true, the Monitor 2 deferral only holds the big
  // screen back when it is true, and the render block further down falls through
  // to the 한복 capture screen (which draws the camera-direction popup through
  // `generating`) when it is false. Flip it to `false` to go back to the popup;
  // keep the `boolean` annotation either way, so the branches it guards do not
  // narrow to unreachable code.
  const playsWaitingGame: boolean = chrome.waitingGames;
  /* 인사동 / 오산 / 화성 announce the finished photo with the 저장하기 / 다시찍기
     popup and never hold Monitor 2 back (see below); 제주 does both its own way. */
  const photoReadyModal = chrome.isInsadong || chrome.isOsan || chrome.isHwaseong;
  const [gameDone, setGameDone] = useState(false);
  const deferredRef = useRef(false);

  // Pick the puzzles and decode their images NOW — sessionId is set the moment
  // the visitor opens the outfit step, which is ~30s of idle network before the
  // capture. Doing it when the game appears would collide with the photo upload
  // and the synthesis request. Several boards, because a fast player is offered
  // 다시 하기 and that replay must not go to the network either.
  const gameRounds = useSpotDiffRounds(playsWaitingGame ? sessionId : null);

  // Hold Monitor 2 on its waiting screen for as long as the game runs, so the
  // big screen doesn't hand over the photo the visitor is still playing for.
  //
  // 인사동 does NOT hold it: the moment the photo lands (the 60s floor) the
  // 저장하기 / 다시찍기 popup opens on this screen and the photo goes up on
  // Monitor 2 with it, and it stays there until the visitor leaves — 다시찍기, 홈,
  // 뒤로, any other page or the idle reset all run `photo:reset`, which puts the
  // big screen back on its attract video. Never deferring also means there is
  // nothing to release, so the hand-over below stays a no-op for 인사동.
  useEffect(() => {
    if (!playsWaitingGame || photoReadyModal || phase !== 'generating' || deferredRef.current) return;
    deferredRef.current = true;
    void window.api.photo.setDeferResultDisplay(true);
  }, [playsWaitingGame, photoReadyModal, phase]);

  // A new session (or a 다시찍기 / 홈) re-arms the gate. Keyed on the phase
  // leaving the generating→result pair rather than on the reset handler, so
  // every route back to the start clears it, not just the button.
  useEffect(() => {
    if (phase === 'generating' || phase === 'result') return;
    setGameDone(false);
    deferredRef.current = false;
  }, [phase]);

  /*
   * Tell the customer display WHICH STAGE of the AR flow is on screen.
   *
   * 제주's VideoSubtitle_귀이 authors a clip per stage and its 재생조건 column
   * names each one — 의상 선택 → Photo, 촬영 가이드 → Photo_SelectHanbok,
   * AI 합성 대기 → Photo_Creating (3편 순환), 합성 완료 → Photo_Complete — and
   * the flow reported a single `photo` screen for all four, so three of those
   * clips could never play.
   *
   * Harmless on the other layouts by construction: their maps resolve all four
   * ids to the Photo_Creating they already showed for `photo` (see videoMap),
   * so this changes what 제주 plays and nothing else.
   *
   * `idle` is skipped — that is the flow not running, and the screen behind it
   * owns the display then (see handleReset).
   */
  useEffect(() => {
    const stage =
      phase === 'clothing' || phase === 'style'
        ? 'photo'
        : phase === 'preview' || phase === 'countdown'
          ? 'photo_guide'
          : phase === 'generating'
            ? 'photo_creating'
            : phase === 'result'
              ? 'photo_complete'
              : null;
    if (stage) void window.api.kiosk.setScreen(stage);
  }, [phase]);

  const handleGameFinish = useCallback(() => {
    setGameDone(true);
    deferredRef.current = false;
    void window.api.photo.releaseResultDisplay();
  }, []);

  const handleReset = (): void => {
    void window.api.photo.reset();
    reset();
    // The photo flow left the display reporting 'photo'/'hanbok_explain'; re-sync
    // it to the screen we return to so the customer display plays its video again.
    void window.api.kiosk.setScreen(screen);
  };

  /**
   * `backgroundId` — the 배경 테마 plate the visitor tapped. Only 제주 offers the
   * choice (RichHanbokSelect step ②); every other layout passes nothing, which
   * makes the AR request skip the change-background template set entirely.
   */
  const handleCapture = async (
    mode: CaptureMode,
    category: string,
    backgroundId: number | null = null,
  ): Promise<void> => {
    const button = resolveButton(kioskId, mode === 'solo' ? 'photo_solo' : 'photo_together');
    void trackEvent({
      name: 'button_clicked',
      payload: {
        screen: 'photo_capture_start',
        mode,
        category,
        backgroundId,
        buttonId: button?.id ?? null,
        buttonName: button?.buttonName ?? null,
        position: button?.position ?? null,
        kioskId,
      },
    });
    // Count the tap in the admin stats (혼자찍기 / 같이찍기). Fire-and-forget, so it
    // never delays the capture; a kiosk with no row (KADA) sends nothing.
    const touch = photoModeTouch(kioskId, mode === 'solo' ? 'solo' : 'together', localIso());
    if (touch) recordMenuTouch(touch);
    await window.api.photo.selectClothing(category);
    await window.api.photo.selectStyle(mode, backgroundId);
    if (chrome.gestureCapture) {
      // The location hands the trigger to the visitor: the press only brings the camera
      // up, and the countdown waits for the open-palm gesture Monitor 2 is
      // watching for. The fallback timers inside the gate (see JejuCameraGuide /
      // CustomerDisplay) are what make this safe on a kiosk whose camera or
      // hand model is dead — the count starts by itself rather than never.
      //
      // It went fleet-wide for a couple of days (2026-08-24 → 08-26) and was
      // pulled back to 제주-only with the legacy camera screen's return: that
      // screen has no palm/fist chips, so a gate behind it would just be a
      // silent 30s stall before the fallback timer fired. That is why
      // `gestureCapture` is documented as requiring `richOutfit` — 인사동 took
      // both together on 2026-09-28, which is what makes the gate safe there.
      await window.api.photo.armGestureGate();
    } else {
      await window.api.photo.beginCountdown();
    }
  };

  // ── 제주 only: the 게임존 while the AI works ───────────────────────────────
  // Deliberately ahead of the capture block, which would otherwise keep drawing
  // the camera-direction popup through `generating`. Note the second clause: the
  // game also survives INTO the result phase, which is what makes the finished
  // photo wait for a player who hasn't finished yet.
  // `errorMessage` opts out: a failed generation leaves the phase on
  // 'generating' (setError does not move it), so without this clause the game
  // would sit on "AI 사진을 마무리하고 있어요" forever over a photo that is never
  // coming. Falling through restores the pre-game behaviour for that path.
  if (
    playsWaitingGame &&
    !errorMessage &&
    (phase === 'generating' || (phase === 'result' && !gameDone))
  ) {
    return (
      <JejuWaitingGames
        rounds={gameRounds}
        aiReady={phase === 'result'}
        onFinish={handleGameFinish}
        onHome={handleReset}
        readyModal={photoReadyModal || chrome.isJeju || chrome.isLotte}
      />
    );
  }

  // ── Outfit selection + capture (countdown → capture → generating) ──────────
  // Keep the AR 한복체험 screen on Monitor 1 throughout; during capture overlay
  // the camera-direction popup ("look at the camera between the screens").
  if (phase === 'clothing' || phase === 'style' || phase === 'preview' || phase === 'countdown' || phase === 'generating') {
    // A failed photo is no longer being taken, whatever the phase says (an AI
    // failure leaves it on 'generating'): give the picker back, with the reason.
    const capturing =
      !errorMessage && (phase === 'preview' || phase === 'countdown' || phase === 'generating');
    // The rich picker redraws this step entirely (API-driven taxonomy,
    // background-theme row, its own layout) — same contract, different screen.
    const Picker = chrome.richOutfit ? RichHanbokSelect : HanbokSelect;
    return (
      <>
        <Picker onHome={handleReset} onCapture={handleCapture} countdownActive={capturing} />
        {errorMessage && <PhotoFailedNotice />}
      </>
    );
  }

  /* ♿ on the result: the bar, the banner, then the page (.resultLow). 오산's frame (7894:56717) keeps
     the promo at the foot and its Kiosk draws the bar; 화성 follows it. */
  const lowResult = lowReach && (isJeju || isLotte || chrome.isInsadong);
  const resultBar = lowResult && (
    <ModeBar
      title={barrierFreeTitle(lang, chrome.isInsadong ? undefined : BARRIER_FREE_KO_JEJU_LOTTE)}
    />
  );

  // ── Result (MARKET kiosks W003/W004, and 제주 except 제주공항 / 여객터미널): WIT Store on Monitor 1; result image big on Monitor 2 ──
  if (phase === 'result' && showsMarketResult) {
    const imageUrl = resultUrl ?? (resultFileName ? generatedUrl(resultFileName) : '');
    const saveUrl = saveQrUrl(resultShareUrl, imageUrl, lang);
    return (
      <div className={lowResult ? styles.resultLow : styles.resultPage} style={modeBarVars}>
        <VoiceIntro keys={VOICE_RESULT} />
        {resultBar}
        {isHwaseong ? (
          <>
            <div className={styles.bgBase} />
            {icon('bg') && <img className={styles.bgHw} src={icon('bg')} alt="" draggable={false} />}
          </>
        ) : (
          icon('bg') && <img className={styles.bg} src={icon('bg')} alt="" draggable={false} />
        )}

        {/* 6980:17803 titles this page AR 한복체험, not 위드마켓 — it is the last
            step of the AR flow rather than a separate shop, and the picker and
            the waiting game above it already carry that title. `photoTitle` is
            the same string those two use. */}
        {/* `subtitleHidden` because THIS page supplies its own description
            below. JejuHeader resolves a subtitle from the sheet (or the generic
            fallback) even when none is passed, and `.subtitle` and
            `.marketSubtitle` are both absolute at top 559 — so without it the
            two descriptions render on the same line, on top of each other. The
            한복 picker already passes it for the same reason
            (RichHanbokSelect). A no-op on the other locations' headers. */}
        <Header title={photoTitle} onHome={handleReset} subtitleHidden />

        {/* 제주 only for now: the 남인사마당 / 오색시장 result pages are on hold. */}
        {isJeju && <p className={styles.marketSubtitle}>{pick(MARKET_SUBTITLE, lang)}</p>}

        <div className={styles.marketBody}>
          {WEB_EMBED_URLS.market ? (
            // eslint-disable-next-line react/no-unknown-property
            <webview src={WEB_EMBED_URLS.market} partition="persist:embeds" className={styles.marketEmbed} />
          ) : (
            <div className={styles.marketPlaceholder}>{ui('marketComingSoon', lang)}</div>
          )}
        </div>

        {/* QR (save to phone) + 저장하기 + 다시찍기 — Figma 1939:17008 */}
        <div className={styles.payActions}>
          <div className={styles.payQrBox}>
            <QRCodeSVG value={saveUrl} level="M" style={{ width: '100%', height: '100%' }} />
          </div>
          <svg className={styles.payArrow} viewBox="0 0 76 86" fill="none" aria-hidden="true">
            <path
              d="M70 43 H8 M32 19 L6 43 L32 67"
              stroke="var(--photo-accent, #fe6c50)"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <button type="button" className={styles.paySaveBtn} onClick={() => setSaveQrOpen(true)}>
            {resultFromSheet(lang).save}
          </button>
          <button type="button" className={styles.payRetakeBtn} onClick={handleReset}>
            {resultFromSheet(lang).retake}
          </button>
        </div>

        {chrome.isOsan ? (
          /* 오산: the shared rail (home · back · ♿), as on every other 오산 page. */
          <OsanLeftNav onHome={handleReset} onBack={handleReset} />
        ) : (
        <div className={`${styles.leftNav} ${isJeju || isLotte ? styles.leftNavJeju : ''}`}>
          <button type="button" className={styles.leftNavBtn} onClick={handleReset} aria-label="홈으로">
            {icon('home-btn') && <img src={icon('home-btn')} alt="" draggable={false} />}
          </button>
          <button type="button" className={styles.leftNavBtn} onClick={handleReset} aria-label="뒤로">
            {icon('back-arrow') && <img src={icon('back-arrow')} alt="" draggable={false} />}
          </button>
          {/* The rail's third control (6980:17803). 제주 and 롯데 only. */}
          {(isJeju || isLotte) && accessibilityIcon && (
            <button
              type="button"
              className={styles.leftNavBtn}
              onClick={toggleLowReach}
              aria-label="저상 화면"
              aria-pressed={lowReach}
            >
              <img src={accessibilityIcon} alt="" draggable={false} />
            </button>
          )}
          <VoiceToggle className={styles.leftNavBtn} />
        </div>
        )}

        <BannerSlot src={banner} onClick={handleReset} label="가상 한복 체험" atFoot={!lowResult} />

        {/* 저장하기 → bigger QR popup so the user can scan it comfortably. */}
        {saveQrOpen && (
          <div className={styles.qrOverlay} onClick={() => setSaveQrOpen(false)}>
            <div className={styles.qrModal} onClick={(e) => e.stopPropagation()}>
              <button type="button" className={styles.qrClose} onClick={() => setSaveQrOpen(false)} aria-label="닫기">
                <X className={styles.qrCloseIcon} strokeWidth={2.4} />
              </button>
              <QRCodeSVG className={styles.qrModalImg} value={saveUrl} level="M" />
            </div>
          </div>
        )}

        {errorMessage && <p className={styles.error}>{errorMessage}</p>}
      </div>
    );
  }

  // ── Result (W001/W002/W005 + KADA): show the result image + QR to save.
  //    W005 lands here DESPITE its card terminal — see showsMarketResult above. ──
  if (phase === 'result') {
    /* KADA has no Localization sheet; every other venue reads its own sheet's
       Photo_* rows over the authored RESULT copy. */
    const c = isKada ? pick(RESULT_KADA, lang) : resultFromSheet(lang);
    const imageUrl = resultUrl ?? (resultFileName ? generatedUrl(resultFileName) : '');
    const saveUrl = saveQrUrl(resultShareUrl, imageUrl, lang);

    return (
      <div className={lowResult ? styles.resultLow : styles.resultPage} style={modeBarVars}>
        <VoiceIntro keys={VOICE_RESULT_PLAIN} />
        {resultBar}
        {isHwaseong ? (
          <>
            <div className={styles.bgBase} />
            {icon('bg') && <img className={styles.bgHw} src={icon('bg')} alt="" draggable={false} />}
          </>
        ) : (
          icon('bg') && <img className={styles.bg} src={icon('bg')} alt="" draggable={false} />
        )}

        {/* onBack mirrors onHome: the result is the end of the flow, so back and
            home both mean "leave it". A no-op for the other four headers, which
            already fall back to onHome — but KadaHeader draws no arrow at all
            without it, which is what left this screen without one. */}
        <Header title={photoTitle} onHome={handleReset} onBack={handleReset} subtitle={c.subtitle} />

        <div className={styles.resultContent}>
          <div className={styles.resultStep}>
            <span className={styles.resultStepNum}>3</span>
            <span className={styles.resultStepTitle}>{c.step}</span>
          </div>

          {resultFileName && (
            <div className={styles.resultPhoto}>
              <img src={generatedUrl(resultFileName)} alt="" draggable={false} />
            </div>
          )}

          <p className={styles.resultHint}>
            {c.saveHint.lead}
            <span className={styles.resultHintAccent}>{c.saveHint.accent}</span>
          </p>

          <div className={styles.resultBottom}>
            <div className={styles.resultQr}>
              <QRCodeSVG value={saveUrl} level="M" style={{ width: '100%', height: '100%' }} />
            </div>
            {/* KADA's frame points an arrow from the QR at the buttons — the same
                glyph the payment kiosks already draw between those two. */}
            {isKada && (
              <svg className={styles.payArrow} viewBox="0 0 76 86" fill="none" aria-hidden="true">
                <path
                  d="M70 43 H8 M32 19 L6 43 L32 67"
                  stroke="var(--photo-accent, #fe6c50)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            <div className={styles.resultButtons}>
              <button type="button" className={styles.resultBtn} onClick={() => setSaveQrOpen(true)}>
                {c.save}
              </button>
              {/* 굿즈제작 opens insarang.kr — a Korean storefront with nothing behind
                  it for a Hanoi visitor, so KADA ships Save + Retake only, and its
                  Retake takes the grey this third slot used to hold. 제주 dropped
                  it too (2026-10-28): an 인사동 shop has nothing for a 제주 visitor. */}
              {!noGoods && (
                <button type="button" className={`${styles.resultBtn} ${styles.resultBtnAlt}`} onClick={() => setGoodsQrOpen(true)}>
                  {c.goods}
                </button>
              )}
              <button type="button" className={noGoods ? `${styles.resultBtn} ${styles.resultBtnAlt}` : styles.resultBtn} onClick={handleReset}>
                {c.retake}
              </button>
            </div>
          </div>

          {/* Description text — sits under the buttons, with a larger gap above. */}
          <div className={styles.resultNote}>
            {c.note.map((line, i) => (
              <span key={i}>
                {i === 0 ? '★ ' : ''}
                {line}
              </span>
            ))}
          </div>
        </div>

        {/* KADA draws home and back in its header, and closes the screen with the
            partner logo bar instead of this floating pair. */}
        {isKada ? (
          icon('partner-bar') && (
            <img className={styles.kadaPartnerBar} src={icon('partner-bar')} alt="" draggable={false} />
          )
        ) : chrome.isOsan ? (
          /* 오산: the shared rail (home · back · ♿), as on every other 오산 page. */
          <OsanLeftNav onHome={handleReset} onBack={handleReset} />
        ) : (
          <div className={`${styles.leftNav} ${isJeju || isLotte ? styles.leftNavJeju : ''}`}>
            {/* 롯데: "Menu" in 홈's place, as on every other 롯데 page (LotteSideRail). */}
            {isLotte ? (
              <NavMenuButton onClick={() => setMenuOpen(true)} />
            ) : (
              <button type="button" className={styles.leftNavBtn} onClick={handleReset} aria-label="홈으로">
                {icon('home-btn') && <img src={icon('home-btn')} alt="" draggable={false} />}
              </button>
            )}
            <button type="button" className={styles.leftNavBtn} onClick={handleReset} aria-label="뒤로">
              {icon('back-arrow') && <img src={icon('back-arrow')} alt="" draggable={false} />}
            </button>
            {(isJeju || isLotte) && accessibilityIcon && (
              <button
                type="button"
                className={styles.leftNavBtn}
                onClick={toggleLowReach}
                aria-label="저상 화면"
                aria-pressed={lowReach}
              >
                <img src={accessibilityIcon} alt="" draggable={false} />
              </button>
            )}
            <VoiceToggle className={styles.leftNavBtn} />
          </div>
        )}

        <BannerSlot src={banner} onClick={handleReset} label="가상 한복 체험" atFoot={!lowResult} />

        {/* 저장하기 → bigger QR popup (save to phone) so the user can scan it comfortably. */}
        {saveQrOpen && (
          <div className={styles.qrOverlay} onClick={() => setSaveQrOpen(false)}>
            <div className={styles.qrModal} onClick={(e) => e.stopPropagation()}>
              <button type="button" className={styles.qrClose} onClick={() => setSaveQrOpen(false)} aria-label="닫기">
                <X className={styles.qrCloseIcon} strokeWidth={2.4} />
              </button>
              <QRCodeSVG className={styles.qrModalImg} value={saveUrl} level="M" />
            </div>
          </div>
        )}

        {isLotte && <LottePhotoMenu open={menuOpen} onClose={() => setMenuOpen(false)} />}

        {/* 굿즈제작 QR popup → insarang.kr */}
        {goodsQrOpen && (
          <div className={styles.qrOverlay} onClick={() => setGoodsQrOpen(false)}>
            <div className={styles.qrModal} onClick={(e) => e.stopPropagation()}>
              <button type="button" className={styles.qrClose} onClick={() => setGoodsQrOpen(false)} aria-label="닫기">
                <X className={styles.qrCloseIcon} strokeWidth={2.4} />
              </button>
              <QRCodeSVG className={styles.qrModalImg} value={GOODS_URL} level="M" />
              <span className={styles.qrModalLabel}>{c.goods}</span>
            </div>
          </div>
        )}

        {errorMessage && <p className={styles.error}>{errorMessage}</p>}
      </div>
    );
  }

  // Fallback (idle / unknown phase) — should not normally render.
  return (
    <>
      {isHwaseong ? (
        <>
          <div className={styles.bgBase} />
          {icon('bg') && <img className={styles.bgHw} src={icon('bg')} alt="" draggable={false} />}
        </>
      ) : (
        icon('bg') && <img className={styles.bg} src={icon('bg')} alt="" draggable={false} />
      )}
      <div className={styles.waitScreen} />
    </>
  );
}
