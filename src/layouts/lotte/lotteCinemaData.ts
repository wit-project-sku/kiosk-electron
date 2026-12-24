/**
 * GET /api/cinema/showtimes → the shape the cinema screens draw (home strip, 상영시간표, 영화 전후
 * 코스). Pure, so it is unit-tested apart from the renderer hooks in lotteLive.ts.
 */
import type { LotteShowtimes } from '@shared/types/lotte';
import type { CinemaMovie } from './lotteSample';
import type { SupportedLanguage as Lang } from '@shared/types/kiosk';

const hm = (iso: string): string => iso.slice(11, 16);
const minutesBetween = (a: string, b: string): number =>
  Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60000));
const GRADES: Record<string, CinemaMovie['grade']> = {
  ALL: '전체',
  '12': '12',
  '15': '15',
  '19': '19',
  '18': '19',
};

/** Local calendar date as the API writes it: 'YYYY-MM-DD'. */
export const localDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * The server's films in the shape the cinema screens draw, keeping only sessions that start on
 * `today` ('YYYY-MM-DD'). The screens compare HH:MM only, and an answer can be from yesterday: the
 * server hands back its last value (old fetchedAt) when 롯데시네마 fails, and LotteService keeps its
 * last good answer offline — so after midnight yesterday's 23:00 would read as still to come.
 */
export function toCinemaMovies(showtimes: LotteShowtimes, today: string): CinemaMovie[] {
  return showtimes.movies
    .map((m) => ({ ...m, showings: m.showings.filter((s) => s.startAt.startsWith(today)) }))
    .filter((m) => m.showings.length > 0)
    .map((m) => ({
    title: m.title,
    grade: m.rating ? (GRADES[m.rating.toUpperCase()] ?? null) : null,
    runtimeMin: m.runtimeMin ?? minutesBetween(m.showings[0]!.startAt, m.showings[0]!.endAt),
    posterUrl: m.posterUrl,
    sessions: m.showings.map((s) => ({
      start: hm(s.startAt),
      startAt: s.startAt,
      end: hm(s.endAt),
      screen: s.screenName,
      format: '',
      seatsLeft: s.seatsLeft,
      seatsTotal: s.seatsTotal,
    })),
  }));
}

/* ── A-06 상영시간 안내 · 시안 1 상영관별 묶음 (WIT-WITH 10061:12426, 2026-12-16) ── */

/** The timetable's chips: 전체 · 스페셜관 · 2시간 이내 · 19시 이후. */
export type CinemaFilter = 'all' | 'special' | 'soon' | 'evening';

const hallNo = (screen: string): number | null => {
  const m = /^(\d+)관$/.exec(screen.trim());
  return m ? Number(m[1]) : null;
};
/**
 * 스페셜관 = a hall with its own name (샤롯데 · 수퍼플렉스 · 수퍼4D …) rather than a number. The feed
 * carries only the name, so the name is the rule.
 */
export const isSpecialHall = (screen: string): boolean =>
  screen.trim() !== '' && hallNo(screen) === null;

const toMin = (hm: string): number => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

/** Does a session (HH:MM) pass the chip, `now` being HH:MM? */
export function passesFilter(
  s: CinemaMovie['sessions'][number],
  filter: CinemaFilter,
  now: string,
): boolean {
  switch (filter) {
    case 'special':
      return isSpecialHall(s.screen);
    case 'soon':
      return toMin(s.start) - toMin(now) <= 120;
    case 'evening':
      return toMin(s.start) >= 19 * 60;
    default:
      return true;
  }
}

/** One movie's sessions by hall: named (스페셜) halls first as they come, then 1관 · 2관 … */
export function hallsOf(
  sessions: CinemaMovie['sessions'],
): { screen: string; sessions: CinemaMovie['sessions'] }[] {
  const byHall = new Map<string, CinemaMovie['sessions']>();
  for (const s of sessions) byHall.set(s.screen, [...(byHall.get(s.screen) ?? []), s]);
  const rank = (screen: string): number => {
    const n = hallNo(screen);
    return n === null ? -1 : n;
  };
  return [...byHall.entries()]
    .map(([screen, list]) => ({
      screen,
      sessions: [...list].sort((a, b) => a.start.localeCompare(b.start)),
    }))
    .sort((a, b) => rank(a.screen) - rank(b.screen));
}

/** 남은 좌석 in red when under a fifth of the hall is left (the 시안: 14/105 red, 24/105 not). */
export const seatsLow = (left: number | null, total: number | null): boolean =>
  left !== null && total !== null && total > 0 && left / total < 0.2;

/**
 * The hall's type line under its name (시안 1: 샤롯데 '2D · LASER', 수퍼플렉스 '2D · 4K'). The feed
 * has none, so one table shared by every site fills it (2026-12-16 — not the sheet): the 롯데시네마
 * named halls by name, matched on the name's start with spaces ignored (샤롯데 · 샤롯데관), and every
 * other hall — 1관 · 2관 … — the common '2D'.
 */
const HALL_TYPES: ReadonlyArray<readonly [string, Partial<Record<Lang, string>>]> = [
  ['샤롯데', { ko: '2D · LASER' }],
  ['수퍼플렉스', { ko: '2D · 4K' }],
  ['수퍼4D', { ko: '4D' }],
  ['컬러리움', { ko: 'LED' }],
  [
    '씨네컴포트',
    {
      ko: '리클라이너',
      en: 'Recliner',
      ja: 'リクライナー',
      zh: '躺椅',
      vi: 'Ghế ngả',
      th: 'เก้าอี้ปรับเอน',
      ru: 'Кресла-реклайнеры',
      id: 'Kursi recliner',
    },
  ],
];

/** Any hall not in the table. */
const COMMON_HALL_TYPE = '2D';

/** The hall's type line in `lang` (Korean when not translated); '' only for a hall with no name. */
export function hallType(screen: string, lang: Lang): string {
  const name = screen.replace(/\s+/g, '');
  if (!name) return '';
  const hit = HALL_TYPES.find(([key]) => name.startsWith(key));
  return hit ? (hit[1][lang] ?? hit[1].ko ?? COMMON_HALL_TYPE) : COMMON_HALL_TYPE;
}

/**
 * SAMPLE (2026-12-16) — two made-up hall rows per movie so the 시안's several-row card can be seen:
 * the feed so far plays each movie in one hall. 샤롯데 runs the movie's times 40 minutes later and
 * 수퍼플렉스 70 minutes later (dropped past midnight), with made-up seat counts. The first movie
 * also gets 수퍼4D with six sessions 35 minutes apart — a hall past the four a line holds, so the chips
 * wrap. Remove when the feed carries several halls (the screen reads `withSampleHalls` only here).
 */
export function withSampleHalls(movies: CinemaMovie[]): CinemaMovie[] {
  const shift = (hm: string, by: number): string | null => {
    const m = toMin(hm) + by;
    return m >= 24 * 60
      ? null
      : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };
  const extra = (
    m: CinemaMovie,
    screen: string,
    by: number,
    total: number,
    left: readonly number[],
  ): CinemaMovie['sessions'] =>
    m.sessions.flatMap((s, i) => {
      const start = shift(s.start, by);
      const end = shift(s.end, by) ?? '23:59';
      return start
        ? [{ start, end, screen, format: '', seatsLeft: left[i % left.length]!, seatsTotal: total }]
        : [];
    });
  /** Six sessions 35 minutes apart from 20 minutes after the movie's first. */
  const many = (m: CinemaMovie): CinemaMovie['sessions'] => {
    const first = m.sessions[0];
    if (!first) return [];
    return [20, 55, 90, 125, 160, 195].flatMap((by, i) => {
      const start = shift(first.start, by);
      return start
        ? [{ start, end: shift(first.end, by) ?? '23:59', screen: '수퍼4D', format: '', seatsLeft: [52, 8, 33, 61, 70, 74][i]!, seatsTotal: 80 }]
        : [];
    });
  };
  return movies.map((m, i) =>
    m.sessions.some((s) => isSpecialHall(s.screen))
      ? m
      : {
          ...m,
          sessions: [
            ...m.sessions,
            ...extra(m, '샤롯데', 40, 32, [10, 4, 15]),
            ...extra(m, '수퍼플렉스', 70, 175, [63, 41, 72, 20]),
            ...(i === 0 ? many(m) : []),
          ],
        },
  );
}
