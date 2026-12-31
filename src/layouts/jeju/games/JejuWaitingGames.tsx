/**
 * 제주 게임존 — the host for everything the visitor can do while the AR 한복
 * photo generates. Drop-in replacement for the old direct render of
 * JejuSpotDiffGame in PhotoWorkflow: same four props, same contract.
 *
 * ══ WHAT THIS FILE IS FOR ═════════════════════════════════════════════
 * The games are leaves. This is the only place that knows a photo exists, and
 * it carries the four rules that used to live inside 틀린그림찾기 — moved here
 * rather than copied into each game, because a copy of a rule per game is a
 * chance per game for one of them to be wrong.
 *
 *  1. THE GAMES OUTLIVE THE WAIT. `GENERATING_MIN_MS` in photo.handlers is a
 *     60s FLOOR, not a deadline. Nothing here ever cuts a game short because
 *     the photo arrived — `aiReady` changes what is OFFERED (a 사진 보기 button
 *     appears), never what is running. Handing the screen over is always the
 *     visitor's tap, or the idle rescue below.
 *
 *  2. onFinish FIRES EXACTLY ONCE. {@link handOver} is idempotent. Note it
 *     guards the hand-over, not the end of a game — games start and end as
 *     often as the visitor likes before the screen is finally given up.
 *
 *  3. NOTHING HERE MAY THROW THE PHOTO AWAY. 홈/뒤로 run the photo reset, and
 *     the photo they discard is one the visitor has already posed for and the
 *     AI is already generating. Everywhere else in the kiosk backing out costs
 *     nothing; here it costs the thing they came for. So the kiosk's real home
 *     is dead until the photo lands — see `navLocked` — and inside a game the
 *     header instead returns to the card menu, which is free.
 *
 *  4. THE LOCK CANNOT OUTLIVE ITS REASON. A generation that neither finishes
 *     nor errors would otherwise seal the visitor on this screen forever; the
 *     global 3-minute inactivity reset is not an escape, because it re-arms on
 *     every touch and someone jabbing the dead 홈 button keeps it from firing.
 *     {@link NAV_LOCK_MAX_MS} is the ceiling.
 *
 * Monitor 2 is held on its waiting screen for the same reason, by PhotoWorkflow
 * via `photo.setDeferResultDisplay` — the big screen must not show the finished
 * photo while the visitor is still playing for it.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { SpotDiffRound } from '@shared/types/spotDiff';
import { trackEvent } from '@renderer/lib/analytics';
import { useKioskStore } from '@renderer/store/kioskStore';
import { JejuSpotDiffGame } from '../JejuSpotDiffGame';
import type { FullScreenGameId, JejuGameId, JejuGameView } from './gameTypes';
import { sfx } from './gameSound';
import { useJejuPointsStore } from './jejuPointsStore';
import { JejuGameHub } from './JejuGameHub';
import { JejuGameMode } from './gameMode/JejuGameMode';
import { isMotionGame } from './gameTypes';
import { useMotionGameState } from './motion/useMotionGameState';
import { MotionRemote } from './motion/components/MotionRemote';
import { PhotoReadyPrompt } from './components/PhotoReadyPrompt';
import { PhotoReadyModal } from './components/PhotoReadyModal';
import { usePhotoChrome } from '../../photo/photoChrome';

/**
 * Hard ceiling on the 홈/뒤로 lock — rule 4 above.
 *
 * Comfortably past the 60s `GENERATING_MIN_MS` hold in photo.handlers.ts, so it
 * never cuts the intended lock short; it only ends a lock that has stopped
 * making sense.
 */
const NAV_LOCK_MAX_MS = 90_000;

/**
 * Nobody has touched the screen for this long AND the photo is ready → the
 * visitor has walked off, so let the result through rather than parking the
 * kiosk on a games menu.
 *
 * Deliberately long — a full minute of nothing. It is the only way the photo
 * ever takes the screen without a tap, and it exists for a kiosk somebody has
 * walked away from, not for a visitor thinking. Armed only once the photo is
 * ready, because before that there is nothing to release to.
 */
const IDLE_RELEASE_MS = 60_000;

interface Props {
  /**
   * 틀린그림찾기 boards for this session, prefetched by PhotoWorkflow. Passed
   * straight through — the other three games need no assets at all, which is
   * why they still work when this is empty.
   */
  rounds: SpotDiffRound[];
  /** True once the AI result has landed (workflow phase === 'result'). */
  aiReady: boolean;
  /** The visitor is done here — the workflow may show the result. */
  onFinish: () => void;
  /** The kiosk's real home. Abandons the photo session. */
  onHome: () => void;
  /** The ready popup's 다시찍기: a new photo session from the outfit step. Without it, 다시찍기 goes home. */
  onRetake?: () => void;
  /**
   * 제주 and 인사동: announce the finished photo with the centred 저장하기 /
   * 다시찍기 popup (Figma 7768:10445) instead of the bottom sheet.
   */
  readyModal?: boolean;
}

export function JejuWaitingGames({ rounds, aiReady, onFinish, onHome, onRetake, readyModal = false }: Props): JSX.Element {
  /* The jump game is off, so every venue opens 틀린그림찾기 already in play.
     No menu to go back to: home/back are the kiosk's until the photo is ready. */
  const { motionGames, fullScreenGames } = usePhotoChrome();
  const singleGame = !motionGames;
  const [view, setView] = useState<JejuGameView>(singleGame ? 'spotdiff' : 'hub');
  const kioskId = useKioskStore((s) => s.config.kioskId);
  const award = useJejuPointsStore((s) => s.award);
  const resetPoints = useJejuPointsStore((s) => s.reset);

  const handedOverRef = useRef(false);
  const lastTouchRef = useRef(Date.now());

  // ── Rule 4: the lock's escape hatch ───────────────────────────────────
  const [navLockExpired, setNavLockExpired] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setNavLockExpired(true), NAV_LOCK_MAX_MS);
    return () => clearTimeout(id);
  }, []);

  /** Rule 3. Released by `aiReady`, not by a clock — see the header. */
  const navLocked = !aiReady && !navLockExpired;

  /** Rule 2. */
  const handOver = useCallback(() => {
    if (handedOverRef.current) return;
    handedOverRef.current = true;
    // Whatever is on the big screen goes with us. The photo result is about to
    // take that monitor, and a motion game left running would keep the camera
    // open and draw over it.
    void window.api.motion.stop();
    onFinish();
  }, [onFinish]);

  // ── Session hygiene ───────────────────────────────────────────────────
  // A new visitor starts on zero, and the total does not survive them: this is
  // a public kiosk with no login, and a score left standing belongs to whoever
  // walks up next. Cleared on the way in AND on the way out.
  useEffect(() => {
    resetPoints();
    sfx.unsilence();
    return () => {
      resetPoints();
      // The games screen is going away — so is anything it started on the
      // customer display. This is the only teardown a motion game gets: the
      // display unmounts it on the broadcast, which releases the camera, the
      // inference loop and every timer with it.
      void window.api.motion.stop();
      // The one moment a scheduled cue could land over the photo result. Games
      // do NOT do this on their own unmount — returning to the menu is an
      // unmount too, and that must not kill sound for the rest of the session.
      sfx.silence();
    };
  }, [resetPoints]);

  // ── The motion games, which live on the OTHER screen ──────────────────
  const motion = useMotionGameState();

  /**
   * A motion game in progress, with somebody actually in front of the camera.
   *
   * This is ACTIVITY, and the idle rescue has to know it. See the effect below.
   */
  const motionInPlay =
    motion.game !== null &&
    motion.phase !== 'result' &&
    motion.tracking !== 'no-player' &&
    motion.tracking !== 'unavailable';

  // ── The idle rescue ───────────────────────────────────────────────────
  //
  // ★ A MOTION GAME IS NOT IDLE.
  //
  // This used to measure activity as TOUCH alone, which is exactly wrong for
  // the camera games: the visitor is two metres back playing with their body
  // and will not touch this screen for the whole run. So the sweep counted the
  // entire game as idle, and the instant the photo landed at 60s it decided
  // nobody was there and yanked the screen away mid-play. That is the reported
  // "as soon as the image arrived it quit the game".
  //
  // Body movement now counts. The sweep still rescues a kiosk somebody has
  // genuinely walked away from — `motionInPlay` goes false the moment the
  // tracker stops seeing anyone.
  useEffect(() => {
    if (!aiReady) return;
    const id = setInterval(() => {
      if (motionInPlay) {
        lastTouchRef.current = Date.now();
        return;
      }
      if (Date.now() - lastTouchRef.current >= IDLE_RELEASE_MS) handOver();
    }, 2000);
    return () => clearInterval(id);
  }, [aiReady, handOver, motionInPlay]);

  const handleAward = useCallback(
    (game: JejuGameId, points: number) => {
      award(game, points);
      void trackEvent({
        name: 'button_clicked',
        payload: { screen: 'photo_jeju_games', game, points, aiReady, kioskId },
      });
    },
    [award, aiReady, kioskId],
  );

  // ── "Your photo is ready — keep playing, or see it?" ─────────────────
  //
  // Asked ONCE, the moment the photo lands, and only over a game: on the menu
  // the status line itself turns into the 사진 보기 button, which is the same
  // question already. Never an automatic hand-over — see PhotoReadyPrompt.
  const [promptOpen, setPromptOpen] = useState(false);
  const promptedRef = useRef(false);
  useEffect(() => {
    if (!aiReady || promptedRef.current || (view === 'hub' && !readyModal)) return;
    promptedRef.current = true;
    setPromptOpen(true);
    sfx.golden();
  }, [aiReady, view, readyModal]);

  /** Stop whatever is on the big screen and come back to the menu. */
  const stopMotion = useCallback(() => {
    void window.api.motion.stop();
    setView('hub');
  }, []);

  /** Same game, new run. `runId` is what makes Monitor 2 remount it. */
  const replayMotion = useCallback(() => {
    if (motion.game) void window.api.motion.start(motion.game);
  }, [motion.game]);

  const trackOpen = useCallback(
    (game: JejuGameId | FullScreenGameId) => {
      void trackEvent({
        name: 'button_clicked',
        payload: { screen: 'photo_jeju_games', action: 'open', game, aiReady, kioskId },
      });
    },
    [aiReady, kioskId],
  );

  const pickGame = useCallback(
    (game: JejuGameId) => {
      // A motion game is not opened here — it is REQUESTED. Main broadcasts it,
      // the customer display mounts it, and this window becomes its remote.
      if (isMotionGame(game)) {
        void window.api.motion.start(game);
        setView('motion');
      } else {
        setView(game);
      }
      trackOpen(game);
    },
    [trackOpen],
  );

  /**
   * 틀린그림찾기 asked to leave.
   *
   * Skip hands the screen back to the photo wait. A finished round does not
   * call this while the photo is still generating — the board offers another
   * round instead, because there is no game menu to return to.
   */
  const backToHub = useCallback(() => setView('hub'), []);

  const finishFromSpotDiff = useCallback(() => {
    if (aiReady) handOver();
    else backToHub();
  }, [aiReady, handOver, backToHub]);

  // Memoised per game. An inline `onAward={(p) => ...}` would be a new function
  // on every render, and each game holds its award callback in an effect's dep
  // list — the effect would re-run on every render of this host. The `doneRef`
  // guards inside the games make that harmless, not free.
  const awardSpotDiff = useCallback((p: number) => handleAward('spotdiff', p), [handleAward]);

  return (
    // One capture-phase listener for the whole screen rather than a
    // `lastTouchRef.current = Date.now()` in every handler in every game. It
    // cannot be swallowed by stopPropagation and it cannot be forgotten by the
    // next game somebody adds.
    <div
      // ♿ on 오산: OsanKiosk moves the photo flow down under its bar
      // (--osan-mode-push); these screens draw their own ♿ layout in screen
      // coordinates, so they take the shift back. Unset elsewhere: a no-op.
      style={{ position: 'absolute', inset: 0, transform: 'translateY(calc(-1 * var(--osan-mode-push, 0px)))' }}
      onPointerDownCapture={() => {
        lastTouchRef.current = Date.now();
      }}
    >
      {/* 제주's full-screen mode has its own menu, boards and popup; every rule above
          still applies to it. */}
      {fullScreenGames && (
        <JejuGameMode
          rounds={rounds}
          isPhotoReady={aiReady}
          isPromptOpen={promptOpen}
          onPromptClose={() => setPromptOpen(false)}
          canLeave={navLockExpired}
          onOpenGame={trackOpen}
          onSeePhoto={handOver}
          onRetake={() => {
            setPromptOpen(false);
            (onRetake ?? onHome)();
          }}
          onHome={onHome}
        />
      )}

      {!fullScreenGames && view === 'hub' && (
        <JejuGameHub
          onPick={pickGame}
          onHome={onHome}
          navLocked={navLocked}
          aiReady={aiReady}
          onSeePhoto={handOver}
        />
      )}

      {/* ── Motion games ────────────────────────────────────────────────
          These do NOT render here. The game itself is full-screen on the
          customer display — see JejuMotionDisplay — because the camera is aimed
          at someone standing back from the kiosk, and a body-controlled game is
          useless on a touchscreen the player has just walked away from. This
          window shows the remote instead. */}
      {!fullScreenGames && view === 'motion' && (
        <MotionRemote
          state={motion}
          onStop={stopMotion}
          onPlayAgain={replayMotion}
          onSeePhoto={handOver}
          aiReady={aiReady}
          onAward={handleAward}
        />
      )}

      {!fullScreenGames && view === 'spotdiff' && (
        <JejuSpotDiffGame
          rounds={rounds}
          aiReady={aiReady}
          onFinish={singleGame ? handOver : finishFromSpotDiff}
          onHome={aiReady ? handOver : onHome}
          // Presence of this prop is what tells 틀린그림찾기 it is hosted: its
          // header stops being the destructive kiosk home and becomes "back to
          // the menu", so its own nav lock no longer applies.
          onExit={singleGame ? undefined : backToHub}
          onAward={awardSpotDiff}
        />
      )}

      {!fullScreenGames && promptOpen && readyModal && (
        <PhotoReadyModal
          onSave={() => {
            setPromptOpen(false);
            handOver();
          }}
          onRetake={() => {
            setPromptOpen(false);
            (onRetake ?? onHome)();
          }}
        />
      )}

      {!fullScreenGames && promptOpen && !readyModal && (
        <PhotoReadyPrompt
          onKeepPlaying={() => setPromptOpen(false)}
          onSeePhoto={() => {
            setPromptOpen(false);
            handOver();
          }}
        />
      )}
    </div>
  );
}
