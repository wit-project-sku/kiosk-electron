/**
 * 롯데시네마 — '롯데시네마의 모든 것' tab (Figma A-06 상영시간표: 잠실 27:241 · 청량리 27:369 ·
 * 건대스타시티 27:442). One white panel: 영화 그 이상의 즐거움 over the lobby photo, then 취향에 따라
 * 즐기는 특별한 영화 경험 over a carousel of the site's halls — the photos sit side by side on a
 * track that follows the finger and slides to the next hall on release; ‹ › (the header's back
 * art, the right one mirrored) slide it one hall too. It wraps (a copy of the last hall before the
 * first and of the first after the last, swapped for the real one once the slide ends); the
 * caption names the hall shown.
 *
 * The panel keeps the frames' artboard tops; under ♿ its box is shorter and scrolls.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import type { Lang } from '@renderer/lib/i18n';
import { useLanguageStore } from '@renderer/store/languageStore';
import { CINEMA_ABOUT_COPY as COPY, type CinemaAbout, type CinemaPhoto } from './lotteCinemaAboutData';
import { lt, ltLines } from './lotteText';
import s from './LotteCinemaAbout.module.css';

/** The panel's top on the artboard (27:259) — the data's tops are artboard px. */
const PANEL_TOP = 850;
/** A drag this far (artboard px) turns the carousel; a shorter one springs back. */
const SWIPE_PX = 120;
/** Between two halls on the track. */
const SLIDE_GAP = 60;
/** The slide to the next hall (and the spring back). */
const SLIDE_MS = 380;

const box = (b: Omit<CinemaPhoto, 'photo' | 'position'>): CSSProperties => ({
  top: b.top - PANEL_TOP,
  width: b.width,
  height: b.height,
  marginLeft: -b.width / 2,
});

/** The 롯데시네마의 모든 것 tab — LotteCinema shows it only where cinemaAbout(kioskId) has a page. */
export function LotteCinemaAbout({ about, lowReach }: { about: CinemaAbout; lowReach: boolean }): JSX.Element {
  const lang = useLanguageStore((st) => st.currentLanguage) as Lang;
  /** The sheet's row for this language, else the frame's Korean. */
  const say = (c: { key: string; ko: string }): string => lt(c.key, lang, c.ko);
  const halls = about.halls;
  const n = halls.length;
  const loop = n > 1;
  /* The track: [last, …halls, first] when it loops, so the first and last halls have a neighbour
     to slide to; `pos` indexes it (1 … n are the halls themselves). */
  const slides = loop ? [halls[n - 1]!, ...halls, halls[0]!] : halls;
  const [pos, setPos] = useState(loop ? 1 : 0);
  /** How far the finger has pulled the track, artboard px. */
  const [pull, setPull] = useState(0);
  const [sliding, setSliding] = useState(false);
  /** A slide is on its way — a new drag waits for it to land. */
  const busy = useRef(false);
  const hall = halls[loop ? (pos - 1 + n) % n : 0]!;

  /** The slide is over: standing on a copy, jump (no animation) to the hall it copies. */
  const settle = useCallback(
    (p: number): void => {
      busy.current = false;
      if (!loop) return;
      if (p === 0) {
        setSliding(false);
        setPos(n);
      } else if (p === n + 1) {
        setSliding(false);
        setPos(1);
      }
    },
    [loop, n],
  );
  /* transitionend does the settling; this covers a slide whose transition never reports. */
  useEffect(() => {
    if (!busy.current) return undefined;
    const t = setTimeout(() => settle(pos), SLIDE_MS + 150);
    return () => clearTimeout(t);
  }, [pos, settle]);

  /* ‹ ›: one hall over. Taps in a row each count — the slide just carries on to the new hall —
     until it stands on a copy, where the next one waits for the swap. */
  const step = (d: number): void => {
    const to = pos + d;
    if (!loop || to < 0 || to > n + 1) return;
    busy.current = true;
    setSliding(true);
    setPull(0);
    setPos(to);
  };

  /** The finger on the photo: where it went down (screen px) and the artboard's scale there. */
  const drag = useRef<{ x: number; scale: number; id: number } | null>(null);
  const onDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (!loop || busy.current) return;
    const el = e.currentTarget;
    const scale = el.getBoundingClientRect().width / el.offsetWidth || 1;
    drag.current = { x: e.clientX, scale, id: e.pointerId };
    el.setPointerCapture(e.pointerId);
    setSliding(false);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const reach = about.hallBox.width + SLIDE_GAP;
    setPull(Math.max(-reach, Math.min(reach, (e.clientX - d.x) / d.scale)));
  };
  const onUp = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const dx = (e.clientX - d.x) / d.scale;
    setSliding(true);
    setPull(0);
    if (e.type === 'pointerup' && Math.abs(dx) >= SWIPE_PX) {
      busy.current = true;
      setPos((p) => p + (dx < 0 ? 1 : -1));
    }
  };

  const hallBox = box(about.hallBox);
  const trackX = -pos * (about.hallBox.width + SLIDE_GAP) + pull;
  const arrow = lotteIconUrl('hdr-back');
  return (
    <div className={`${s.scroll} ${lowReach ? s.scrollLow : ''}`}>
      <div className={s.panel}>
        <p className={s.title} style={{ top: 1015 - PANEL_TOP }}>
          {say(COPY.title)}
        </p>
        <p className={s.lead} style={{ top: 1126 - PANEL_TOP }}>
          {ltLines(COPY.lead.key, lang, COPY.lead.ko).map((l, i) => (
              <span key={i} className={s.line}>
                {l}
              </span>
            ))}
        </p>
        <img
          src={lotteIconUrl(about.lobby.photo)}
          alt=""
          className={`${s.photo} ${s.lobby}`}
          style={{ ...box(about.lobby), objectPosition: about.lobby.position }}
          draggable={false}
        />

        <p className={s.title} style={{ top: 2368 - PANEL_TOP }}>
          {say(COPY.hallsTitle)}
        </p>
        <p className={s.lead} style={{ top: about.hallsLineTop - PANEL_TOP }}>
          {say(COPY.hallsLine)}
        </p>
        <div
          className={s.hallView}
          style={hallBox}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <div
            className={s.hallTrack}
            style={{
              gap: SLIDE_GAP,
              transform: `translateX(${trackX}px)`,
              transition: sliding ? `transform ${SLIDE_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1)` : 'none',
            }}
            onTransitionEnd={(e) => {
              if (e.target === e.currentTarget && e.propertyName === 'transform') settle(pos);
            }}
          >
            {slides.map((h, i) => (
              <img
                key={i}
                src={lotteIconUrl(h.photo)}
                alt={i === pos ? say({ key: h.key, ko: h.name }) : ''}
                aria-hidden={i === pos ? undefined : true}
                className={s.hallSlide}
                style={{ width: about.hallBox.width, height: about.hallBox.height }}
                draggable={false}
              />
            ))}
          </div>
        </div>
        {loop && arrow && (
          <>
            <button type="button" className={`${s.arrow} ${s.arrowPrev}`} aria-label="이전 상영관" onClick={() => step(-1)}>
              <img src={arrow} alt="" draggable={false} />
            </button>
            <button type="button" className={`${s.arrow} ${s.arrowNext}`} aria-label="다음 상영관" onClick={() => step(1)}>
              <img src={arrow} alt="" draggable={false} />
            </button>
          </>
        )}
        <p className={s.caption} style={{ top: 3441 - PANEL_TOP }} aria-live="polite">
          {say({ key: hall.key, ko: hall.name })}
        </p>
      </div>
    </div>
  );
}
