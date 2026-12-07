/**
 * 롯데시네마 — two tabs under a title-only header (Figma A-06 상영시간표 2026-12-02: 잠실 27:241 ·
 * 청량리 27:369 · 건대스타시티 27:442): 상영관 안내, the timetable this screen always was (and opens
 * on), and 롯데시네마의 모든 것 (LotteCinemaAbout).
 *
 * 상영관 안내 — the earlier A-06 (W012 8754:656 · W013 8754:805 · W014 8754:943). By movie, like
 * the cinema's own booking page; the chosen session is red (the top movie's first time until one is
 * tapped) and sessions that have started are hidden.
 *
 * Data: GET /api/cinema/showtimes for this kiosk (lotteLive.ts), the sample timetable until the
 * first answer. Rating, poster and seats are optional in the feed and drawn only when present.
 */
import { useEffect, useMemo, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { LottePageFrame } from './LottePageFrame';
import { LotteTabRow } from './LotteTabRow';
import { LotteCinemaAbout } from './LotteCinemaAbout';
import { cinemaAbout } from './lotteCinemaAboutData';
import { useVoiceIntro } from '../jeju/voice/intro';
import { belowModeBar } from './lowReach';
import { useCinemaMovies } from './lotteLive';
import { lotteSite } from './lotteSample';
import { lt } from './lotteText';
import { hallName, minutes, ratingLabel } from './lotteCopy';
import c from './lotteContent.module.css';
import k from './LotteCinema.module.css';

type CinemaTab = 'showtimes' | 'about';

/** 음성 안내: each tab's intro — the timetable's is also the route's (lotteVoice). */
const VOICE_INTROS: Record<CinemaTab, readonly string[]> = {
  showtimes: ['lotte.cinema.schedule'],
  about: ['lotte.cinema.about'],
};

const hmNow = (d: Date): string =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export function LotteCinema({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const { movies: feed, cinemaName } = useCinemaMovies();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  /* The server already drops started sessions, but only as often as it is asked. */
  const movies = useMemo(
    () =>
      feed
        .map((m) => ({ ...m, sessions: m.sessions.filter((s) => s.start >= hmNow(now)) }))
        .filter((m) => m.sessions.length > 0),
    [feed, now],
  );
  /*
   * The red card is the chosen session: the top movie's first time until the visitor taps another.
   * A choice that has since started (and dropped off) falls back to the top one.
   */
  const [picked, setPicked] = useState<{ title: string; start: string } | null>(null);
  const chosen = useMemo(() => {
    const hit = picked && movies.find((m) => m.title === picked.title)?.sessions.some((s) => s.start === picked.start);
    if (hit) return picked;
    const top = movies[0];
    return top?.sessions[0] ? { title: top.title, start: top.sessions[0].start } : null;
  }, [movies, picked]);
  const site = lotteSite(controller.kioskId);
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const [tab, setTab] = useState<CinemaTab>('showtimes');
  useVoiceIntro(VOICE_INTROS[tab]);
  /* 롯데시네마의 모든 것 is a per-site frame; a site without one (W015) shows 상영관 안내 alone. */
  const about = cinemaAbout(controller.kioskId);
  const tabs: { id: CinemaTab; label: string }[] = [
    { id: 'showtimes', label: lt('Cinema_Tab_Showtimes', lang, { ko: '상영관 안내', en: 'Showtimes' }) },
    ...(about
      ? [{ id: 'about' as const, label: lt('Cinema_Tab_About', lang, { ko: '롯데시네마의 모든 것', en: 'All about LOTTE CINEMA' }) }]
      : []),
  ];
  return (
    <LottePageFrame
      controller={controller}
      title={lt('MainButton_Cinema', lang, { ko: '롯데시네마', en: 'LOTTE CINEMA' })}
      /* The frames draw the tab row where the description line was. */
      subtitleHidden
      showBanner={false}
      /* ♿: header under the bar, the tab row at the foot (LotteTabRow .tabsLow). */
      lowReachModeBar
      lowReachShift={belowModeBar()}
    >
      <LotteTabRow
        tabs={tabs}
        value={tab}
        onChange={setTab}
        className={`${k.tabs} ${lowReach ? '' : k.tabsTop}`}
      />
      {tab === 'about' && about ? (
        <LotteCinemaAbout about={about} lowReach={lowReach} />
      ) : (
        <div className={`${c.body} ${lowReach ? c.bodyAboveTabs : k.body}`}>
          <div className={c.cinemaHead}>
            <span className={c.cinemaName}>
              {lt('Cinema_Name', lang, { ko: `롯데시네마 ${cinemaName ?? site.cinema}`, en: 'LOTTE CINEMA' }, controller.kioskId)}
            </span>
            <span className={c.cinemaNote}>
              {lt('Cinema_SeatUpdate', lang, { ko: '좌석 수는 5분마다 갱신됩니다', en: 'Seats update every 5 minutes' })}
            </span>
          </div>
          <div className={c.scroll}>
            {movies.length === 0 && (
              <div className={c.cinemaEmpty} data-voice-state="empty">
                {lt('Cinema_NoShow', lang, { ko: '오늘 남은 상영이 없습니다.', en: 'No more showtimes today.' })}
              </div>
            )}
            {movies.map((m) => (
              <div key={m.title} className={c.movie}>
                {m.posterUrl ? (
                  <img src={m.posterUrl} alt="" className={c.poster} draggable={false} />
                ) : (
                  <div className={c.poster}>{m.title}</div>
                )}
                <div className={c.movieBody}>
                  <div className={c.movieTitle}>
                    {m.grade && (
                      <span
                        className={`${c.grade} ${c[`grade${m.grade}`] ?? ''}`}
                        title={ratingLabel(m.grade, lang)}
                        aria-label={ratingLabel(m.grade, lang)}
                      >{/* 전체 (all ages) is the one word on the badge; ages are numbers. */}
                        {m.grade === '전체' && lang !== 'ko' ? 'ALL' : m.grade}
                      </span>
                    )}
                    {m.title}
                  </div>
                  <div className={c.movieMeta}>
                    {minutes(m.runtimeMin, lang)}
                  </div>
                  <div className={c.times}>
                    {m.sessions.map((s) => {
                      const on = chosen?.title === m.title && chosen.start === s.start;
                      return (
                        <button
                          key={s.start}
                          type="button"
                          className={`${c.time} ${on ? c.timeSoon : ''}`}
                          aria-pressed={on}
                          onClick={() => setPicked({ title: m.title, start: s.start })}
                        >
                          <span className={c.timeStart}>{s.start}</span>
                          <span className={c.timeInfo}>
                            {s.format ? `${hallName(s.screen, lang)} · ${s.format}` : hallName(s.screen, lang)}
                          </span>
                          {s.seatsLeft != null && s.seatsTotal != null && (
                            <span className={c.timeInfo}>
                              {lt('Home_Cinema_Seats', lang, { ko: '남은 좌석', en: 'Seats' })} {s.seatsLeft}/{s.seatsTotal}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </LottePageFrame>
  );
}
