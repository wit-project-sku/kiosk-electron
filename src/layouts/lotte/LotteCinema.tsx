/**
 * 롯데시네마 — two tabs under a title-only header (Figma A-06 상영시간표 2026-12-02: 잠실 27:241 ·
 * 청량리 27:369 · 건대스타시티 27:442): 상영관 안내, the timetable this screen always was (and opens
 * on), and 롯데시네마의 모든 것 (LotteCinemaAbout).
 *
 * 상영시간 안내 — A-06 시안 1 상영관별 묶음 (WIT-WITH 10061:12426, 2026-12-16): chips 전체 · 스페셜관 ·
 * 2시간 이내 · 19시 이후, then one card per movie (poster · rating · title · 'N분 · N개관') with a
 * row per hall and its sessions. The chosen session is red (the top movie's first time until one is
 * tapped), 남은 좌석 turns red under a fifth, and sessions that have started are hidden. The feed
 * has no hall type (2D · LASER …): every hall takes it from one shared table (hallType) — named
 * halls by name, the rest '2D'.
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
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { belowModeBar } from './lowReach';
import { useCinemaMovies } from './lotteLive';
import { lotteSite } from './lotteSample';
import { lt, ltn } from './lotteText';
import { hallName, minutes, ratingLabel } from './lotteCopy';
import c from './lotteContent.module.css';
import k from './LotteCinema.module.css';
import { useReportScreen } from './lotteScreenReport';
import { hallType, hallsOf, passesFilter, seatsLow, withSampleHalls, type CinemaFilter } from './lotteCinemaData';
import type { Lang } from '@renderer/lib/i18n';

type CinemaTab = 'showtimes' | 'about';

/** 음성 안내: each tab's intro — the timetable's is also the route's (lotteVoice). */
const VOICE_INTROS: Record<CinemaTab, readonly string[]> = {
  showtimes: ['lotte.cinema.schedule'],
  about: ['lotte.cinema.about'],
};

/** The timetable's chips (시안 1): 전체 is the sheet's shared Tab_All. */
const FILTERS: { id: CinemaFilter; key: string; copy: Partial<Record<Lang, string>> }[] = [
  { id: 'all', key: 'Tab_All', copy: { ko: '전체', en: 'All' } },
  {
    id: 'special',
    key: 'Cinema_Filter_Special',
    copy: { ko: '스페셜관', en: 'Special', ja: 'スペシャル館', zh: '特别厅', vi: 'Phòng đặc biệt', th: 'โรงพิเศษ', ru: 'Спецзалы', id: 'Studio spesial' },
  },
  {
    id: 'soon',
    key: 'Cinema_Filter_Soon',
    copy: { ko: '2시간 이내', en: 'Within 2 hours', ja: '2時間以内', zh: '2小时内', vi: 'Trong 2 giờ', th: 'ภายใน 2 ชม.', ru: 'В течение 2 ч', id: 'Dalam 2 jam' },
  },
  {
    id: 'evening',
    key: 'Cinema_Filter_Evening',
    copy: { ko: '19시 이후', en: 'After 7 PM', ja: '19時以降', zh: '19点以后', vi: 'Sau 19 giờ', th: 'หลัง 19:00 น.', ru: 'После 19:00', id: 'Setelah 19.00' },
  },
];
/** '7개관' — how many halls a movie plays in today. */
const HALL_COUNT: Partial<Record<Lang, string>> = {
  ko: '{n}개관', en: '{n} screens', ja: '{n}スクリーン', zh: '{n}个影厅', vi: '{n} phòng chiếu', th: '{n} โรง', ru: 'Залов: {n}', id: '{n} studio',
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
  const [filter, setFilter] = useState<CinemaFilter>('all');
  /* The server already drops started sessions, but only as often as it is asked. */
  const movies = useMemo(
    () =>
      // SAMPLE: two made-up hall rows per movie until the feed plays one in several (withSampleHalls).
      withSampleHalls(feed)
        .map((m) => ({
          ...m,
          sessions: m.sessions.filter((s) => s.start >= hmNow(now) && passesFilter(s, filter, hmNow(now))),
        }))
        .filter((m) => m.sessions.length > 0),
    [feed, now, filter],
  );
  /*
   * The red card is the chosen session: the top movie's first time until the visitor taps another.
   * A choice that has since started (and dropped off) falls back to the top one.
   */
  const [picked, setPicked] = useState<{ title: string; start: string; screen: string } | null>(null);
  // Picking a 회차 plays Cinema-2; entering played Cinema-1 (or CinemaInfo from the home board).
  useReportScreen(picked ? 'cinema_session' : null);
  const chosen = useMemo(() => {
    const hit =
      picked &&
      movies
        .find((m) => m.title === picked.title)
        ?.sessions.some((s) => s.start === picked.start && s.screen === picked.screen);
    if (hit) return picked;
    const top = movies[0];
    return top?.sessions[0] ? { title: top.title, start: top.sessions[0].start, screen: top.sessions[0].screen } : null;
  }, [movies, picked]);
  const site = lotteSite(controller.kioskId);
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const [tab, setTab] = useState<CinemaTab>('showtimes');
  useVoiceIntro(VOICE_INTROS[tab]);
  const tabs: { id: CinemaTab; label: string }[] = [
    { id: 'showtimes', label: lt('Cinema_Tab_Showtimes', lang, { ko: '상영시간 안내', en: 'Showtimes' }) },
    { id: 'about', label: lt('Cinema_Tab_About', lang, { ko: '롯데시네마의 모든 것', en: 'All about LOTTE CINEMA' }) },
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
      {tab === 'about' ? (
        <LotteCinemaAbout kioskId={controller.kioskId} lowReach={lowReach} />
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
          <div className={k.filters} role="tablist">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={f.id === filter}
                className={`${k.filter} ${f.id === filter ? k.filterOn : ''}`}
                onClick={() => setFilter(f.id)}
              >
                {lt(f.key, lang, f.copy)}
              </button>
            ))}
          </div>
          <div className={c.scroll}>
            {movies.length === 0 && (
              <div className={c.cinemaEmpty} data-voice-state="empty">
                {lt('Cinema_NoShow', lang, { ko: '오늘 남은 상영이 없습니다.', en: 'No more showtimes today.' })}
              </div>
            )}
            {movies.map((m) => {
              const halls = hallsOf(m.sessions);
              return (
                <div key={m.title} className={k.movie}>
                  <div className={k.movieHead}>
                    {m.posterUrl ? (
                      <img src={m.posterUrl} alt="" className={k.poster} draggable={false} />
                    ) : (
                      <div className={k.poster}>{m.title}</div>
                    )}
                    <div className={k.movieText}>
                      <div className={c.movieTitle}>
                        {m.grade && (
                          <span
                            className={`${c.grade} ${c[`grade${m.grade}`] ?? ''}`}
                            title={ratingLabel(m.grade, lang)}
                            aria-label={ratingLabel(m.grade, lang)}
                          >
                            {/* 전체 (all ages) is the one word on the badge; ages are numbers. */}
                            {m.grade === '전체' && lang !== 'ko' ? 'ALL' : m.grade}
                          </span>
                        )}
                        {m.title}
                      </div>
                      <div className={c.movieMeta}>
                        {minutes(m.runtimeMin, lang)} · {ltn('Cinema_HallCount', lang, HALL_COUNT, halls.length)}
                      </div>
                    </div>
                  </div>
                  {halls.map((h) => (
                    <div key={h.screen} className={k.hall}>
                      <div className={k.hallHead}>
                        <span className={k.hallName}>{hallName(h.screen, lang)}</span>
                        {hallType(h.screen, lang) && <span className={k.hallType}>{hallType(h.screen, lang)}</span>}
                      </div>
                      <div className={k.hallTimes}>
                        {h.sessions.map((s) => {
                          const on = chosen?.title === m.title && chosen.start === s.start && chosen.screen === s.screen;
                          return (
                            <button
                              key={s.start}
                              type="button"
                              className={`${c.time} ${k.time} ${on ? c.timeSoon : ''}`}
                              aria-pressed={on}
                              onClick={() => setPicked({ title: m.title, start: s.start, screen: s.screen })}
                            >
                              <span className={c.timeStart}>{s.start}</span>
                              {s.seatsLeft != null && s.seatsTotal != null && (
                                <span
                                  className={`${c.timeInfo} ${k.seats} ${!on && seatsLow(s.seatsLeft, s.seatsTotal) ? k.seatsLow : ''}`}
                                >
                                  {lt('Home_Cinema_Seats', lang, { ko: '남은 좌석', en: 'Seats left' })} {s.seatsLeft}/
                                  {s.seatsTotal}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </LottePageFrame>
  );
}
