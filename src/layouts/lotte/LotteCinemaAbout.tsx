/**
 * 롯데시네마 — '롯데시네마의 모든 것' tab (Figma A-06 상영시간표: 잠실 27:241 · 청량리 27:369 ·
 * 건대스타시티 27:442). One white panel: 영화 그 이상의 즐거움 over the lobby photo, then 취향에 따라
 * 즐기는 특별한 영화 경험 over a carousel of the site's halls — ‹ › (the header's back art, the right
 * one mirrored) or a swipe step through them, wrapping; the caption names the hall shown.
 *
 * The panel keeps the frames' artboard tops; under ♿ its box is shorter and scrolls.
 */
import { useRef, useState, type CSSProperties } from 'react';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import type { Lang } from '@renderer/lib/i18n';
import { useLanguageStore } from '@renderer/store/languageStore';
import type { KioskId } from '@shared/types/kiosk';
import { CINEMA_ABOUT_COPY as COPY, cinemaAbout, type CinemaPhoto } from './lotteCinemaAboutData';
import { lt, ltLines } from './lotteText';
import s from './LotteCinemaAbout.module.css';

/** The panel's top on the artboard (27:259) — the data's tops are artboard px. */
const PANEL_TOP = 850;
/** A drag this long across the hall photo turns the carousel. */
const SWIPE_PX = 80;

const box = (b: Omit<CinemaPhoto, 'photo' | 'position'>): CSSProperties => ({
  top: b.top - PANEL_TOP,
  width: b.width,
  height: b.height,
  marginLeft: -b.width / 2,
});

export function LotteCinemaAbout({ kioskId, lowReach }: { kioskId: KioskId; lowReach: boolean }): JSX.Element {
  const about = cinemaAbout(kioskId);
  const lang = useLanguageStore((st) => st.currentLanguage) as Lang;
  /** The sheet's row for this language, else the frame's Korean. */
  const say = (c: { key: string; ko: string }): string => lt(c.key, lang, c.ko);
  const halls = about.halls;
  const [at, setAt] = useState(0);
  const step = (d: number): void => setAt((i) => (i + d + halls.length) % halls.length);
  const hall = halls[at % halls.length]!;

  const downX = useRef<number | null>(null);
  const onDown = (e: React.PointerEvent): void => {
    downX.current = e.clientX;
  };
  const onUp = (e: React.PointerEvent): void => {
    const x0 = downX.current;
    downX.current = null;
    if (x0 == null || halls.length < 2) return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) >= SWIPE_PX) step(dx < 0 ? 1 : -1);
  };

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
        <img
          key={hall.photo}
          src={lotteIconUrl(hall.photo)}
          alt={say({ key: hall.key, ko: hall.name })}
          className={`${s.photo} ${s.hall}`}
          style={box(about.hallBox)}
          draggable={false}
          onPointerDown={onDown}
          onPointerUp={onUp}
          onPointerCancel={() => (downX.current = null)}
        />
        {halls.length > 1 && arrow && (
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
