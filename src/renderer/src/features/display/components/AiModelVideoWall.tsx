import { useEffect, useRef, useState } from 'react';
import type { DisplayClip } from '@renderer/lib/videoMap';
import logoUrl from '@renderer/assets/icons/insadong/park-sul-nyeo-logo.svg';
import { VideoWallEngine, type WallLayer } from '../videoWallEngine';
import styles from './AiModelVideoWall.module.css';

interface AiModelVideoWallProps {
  /** Ordered clips for the current screen (sheet order). One loops; several
   *  auto-advance on completion, wrapping (e.g. home 기본화면_1…10). */
  clips: DisplayClip[];
  /** Hide the built-in logo + label (the generating screen renders its own). */
  hideLabel?: boolean;
  /** Hide just the top-left brand logo (e.g. Osaek/Hwaseong have no PARK SUL NYEO logo). */
  hideLogo?: boolean;
  /** Play the list through exactly once — no looping, no wrapping — and call
   *  `onDone` when the last clip ends. Used for the one-shot weather clip, which
   *  must hand the display back to the idle sequence when it finishes. */
  playOnce?: boolean;
  /** Fires when a `playOnce` list reaches the end of its last clip. */
  onDone?: () => void;
  /**
   * The clip most likely to be asked for NEXT (e.g. the neighbouring tab's
   * clip — see siblingClipUrls). While the current list is a single looping
   * clip the back layer has nothing to preload, so it warms this URL instead;
   * a screen change that lands on exactly it then swaps with a ready, decoded
   * layer — instant — and a different target simply overwrites the layer as
   * always. Ignored for multi-clip lists (the back layer is busy with the
   * cycle) and for playOnce lists. Pass it DEFERRED (only once the screen has
   * settled): the whole point is to use idle time, never the switch itself.
   */
  preloadUrl?: string | null;
}

/**
 * AI-model video for the customer display, with a TWO-LAYER double buffer:
 *
 * - A single clip loops forever (native `loop`).
 * - Several clips auto-advance on `ended`, wrapping — this is how the sheet's
 *   numbered home videos (기본화면_1…10) cycle.
 * - `playOnce` opts out of both: the list runs through once and reports `onDone`.
 * - The back layer always has the NEXT clip preloaded, so advancing is an
 *   instant cut with no black frame. On a screen change the swap happens
 *   IMMEDIATELY: the layers switch by z-order, and since a <video> paints
 *   nothing until its first frame is decoded, the outgoing clip (still playing
 *   underneath) covers exactly the decode gap — no wait, no blank.
 * - A clip that fails to load or play is skipped; if none of the screen's clips
 *   works, the previous video stays and they are tried again later.
 *
 * All of that lives in VideoWallEngine; this component renders the two layers
 * and passes it their events. Stacking is driven by React state (`front`); the
 * video `src` is set by the engine so React never clears it on re-render.
 */
export function AiModelVideoWall({
  clips,
  hideLabel = false,
  hideLogo = false,
  playOnce = false,
  onDone,
  preloadUrl = null,
}: AiModelVideoWallProps): JSX.Element | null {
  const aRef = useRef<HTMLVideoElement>(null);
  const bRef = useRef<HTMLVideoElement>(null);
  const [front, setFront] = useState<WallLayer>('a');
  const [active, setActive] = useState<DisplayClip | null>(null);
  const [engine] = useState(
    () =>
      new VideoWallEngine({
        video: (layer) => (layer === 'a' ? aRef.current : bRef.current),
        onFront: setFront,
        onClip: setActive,
      }),
  );

  // Before the effects below: they act on the current props.
  useEffect(() => {
    engine.playOnce = playOnce;
    engine.onDone = onDone;
  });

  // Mount + whenever the screen's clip set changes (stable URL signature, since
  // clipsForScreen returns a fresh array each render).
  const sig = clips.map((c) => c.url).join('|');
  useEffect(() => {
    engine.show(clips);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, sig]);
  useEffect(() => () => engine.reset(), [engine]);

  // The predicted-next warm-up arrives DEFERRED (CustomerDisplay only updates
  // preloadUrl once the screen has settled, so warming never competes with the
  // switch itself) — which means it changes without the clip signature changing.
  useEffect(() => {
    if (preloadUrl) engine.warm(preloadUrl);
  }, [engine, preloadUrl]);

  if (clips.length === 0) return null;

  // Label/subtitle are rendered from the LIVE clips prop (matched by URL), not
  // the imperatively-stored `active` clip. This way a language change — which
  // recomputes the clips with new subtitle/label text but the SAME video URL —
  // updates the caption immediately, instead of only on the next clip/screen
  // change. Falls back to the stored clip if the URL isn't in the new list.
  const activeClip = active ? clips.find((c) => c.url === active.url) ?? active : null;

  return (
    <div className={styles.wrap}>
      <video
        ref={aRef}
        className={`${styles.video} ${front === 'a' ? styles.show : styles.hide}`}
        muted
        playsInline
        preload="auto"
        onLoadedData={() => engine.handleReady('a')}
        onCanPlay={() => engine.handleReady('a')}
        onEnded={() => engine.handleEnded('a')}
        onError={() => engine.handleError('a')}
      />
      <video
        ref={bRef}
        className={`${styles.video} ${front === 'b' ? styles.show : styles.hide}`}
        muted
        playsInline
        preload="auto"
        onLoadedData={() => engine.handleReady('b')}
        onCanPlay={() => engine.handleReady('b')}
        onEnded={() => engine.handleEnded('b')}
        onError={() => engine.handleError('b')}
      />

      {/* 박술녀 logo only over the clips where the model wears the PARK SUL NYEO
          hanbok (the sheet's 참고(reference) column) — not a brand mark on every clip. */}
      {!hideLabel && !hideLogo && activeClip?.hanbok && (
        <img className={styles.logo} src={logoUrl} alt="" draggable={false} />
      )}
      {!hideLabel && activeClip?.label && <div className={styles.label}>{activeClip.label}</div>}
      {activeClip?.subtitle && <div className={styles.subtitle}>{activeClip.subtitle}</div>}
    </div>
  );
}
