/**
 * The '롯데' 뭐하지 결과 QR: the course as the phone page (direction-fe `/lotte`,
 * src/lotte/course.ts there — keep the two in step). All three courses: 영화 전후, 롯데 추천 and
 * 나만의 코스 without a film.
 *
 *   /lotte?k=13&c=m&p=1&t=1730&f=7F.8F&i=0.1&d=420
 *         &w=x&m=<movie>&r=122&s=1915&h=6&ew=4          (영화 only)
 *         &st=1                                          (추천 · 커스텀 only)
 *         &x=6056.1735.40.3.B2F.2000.120.0_5702.1820.25.2.2F.2130.60.d  [&n1=<name>] [&sk=4] [&l=en]
 *
 *   c  m 영화 · r 롯데 추천 · c 커스텀     p 방문 인원 index     t 지금 여기 HHMM
 *   f  kiosk floor . cinema floor        i / sk picked / unplaced 즐길 거리 as INTERESTS indexes
 *   d  이동거리 in metres (the server's totalMeters)            st 머무를 시간 index
 *   x  a place is `shopId.arriveHHMM.stayMin.walkMin.floor.closeHHMM.walkMetres.interest`
 *      (interest: INTERESTS index, `d` filled the default way, empty for none)
 *
 * Like the 제주 AI 코스 QR (aiCourseSave.ts), the plan rides as numbers, and the phone fetches the
 * name, category and photo from GET /api/shops/{id} in its own language. The movie title is the
 * one text field (there is nothing to look it up by). A shop from the kiosk's collected list
 * (id ≥ 900000) is not in the API, so its name rides along as `n<index>`.
 */
import type { KioskId } from '@shared/types/kiosk';
import type { Lang } from '@renderer/lib/i18n';
import type { CinemaMovie, CinemaSession } from './lotteSample';
import { INTERESTS, shopHours, siteFloors, type Course, type CourseWhen, type Interest } from './lotteCoursePlan';

const LOCAL_ID_FROM = 900_000;
const hhmm = (min: number): string =>
  `${String(Math.floor(min / 60) % 24).padStart(2, '0')}${String(min % 60).padStart(2, '0')}`;
const hhmmOf = (hm: string): string => hm.replace(':', '').padStart(4, '0');
/** The phone page knows these eight; 중국어 간체/번체 both read as zh. */
const PHONE_LANGS = new Set(['ko', 'en', 'ja', 'zh', 'vi', 'th', 'ru', 'id']);
const interestIndexes = (list: readonly Interest[]): string =>
  list
    .map((i) => INTERESTS.indexOf(i))
    .filter((i) => i >= 0)
    .join('.');

export type CourseLinkKind = 'movie' | 'recommend' | 'custom';

export function lotteCourseUrl(
  base: string | null,
  args: {
    kioskId: KioskId;
    lang: Lang;
    kind: CourseLinkKind;
    party: number;
    course: Course;
    /** The server's totalMeters, when it planned the course. */
    meters?: number | null;
    /** The 즐길 거리 the visitor picked (none on 롯데 추천). */
    picks?: readonly Interest[];
    /** 머무를 시간 index — 추천 · 커스텀. */
    stay?: number;
    /** 영화 only. */
    when?: CourseWhen;
    movie?: Pick<CinemaMovie, 'title' | 'runtimeMin'>;
    session?: CinemaSession;
  },
): string | null {
  if (!base) return null;
  const { kioskId, lang, kind, party, course, meters, picks = [], stay, when, movie, session } = args;
  if (kind === 'movie' && (!movie || !session)) return null;
  const floors = siteFloors(kioskId);
  const q = new URLSearchParams();
  q.set('k', kioskId.replace(/\D/g, '').replace(/^0+/, ''));
  const phoneLang = lang.startsWith('zh') ? 'zh' : lang;
  if (phoneLang !== 'ko' && PHONE_LANGS.has(phoneLang)) q.set('l', phoneLang);
  q.set('c', kind === 'movie' ? 'm' : kind === 'recommend' ? 'r' : 'c');
  q.set('p', String(party));
  if (kind === 'movie' && movie && session) {
    q.set('w', when === 'before' ? 'b' : when === 'after' ? 'a' : 'x');
    q.set('m', movie.title);
    q.set('r', String(movie.runtimeMin));
    q.set('s', hhmmOf(session.start));
    q.set('h', /^(\d+)관$/.exec(session.screen)?.[1] ?? session.screen);
  } else if (stay != null) {
    q.set('st', String(stay));
  }
  const here = course.stops.find((x) => x.kind === 'here');
  if (here) q.set('t', hhmm(here.at));
  q.set('f', `${here?.floor || floors.kiosk}.${kind === 'movie' ? (floors.cinema ?? '') : ''}`);
  const enter = course.stops.find((x) => x.kind === 'enter');
  if (enter?.walk != null) q.set('ew', String(enter.walk));
  const picked = interestIndexes(picks);
  if (picked) q.set('i', picked);
  const skipped = interestIndexes(course.skipped);
  if (skipped) q.set('sk', skipped);
  if (meters != null && Number.isFinite(meters)) q.set('d', String(Math.round(meters)));

  const places = course.stops.filter((x) => x.kind === 'place' && x.shop);
  const names: Array<[string, string]> = [];
  const x = places.map((stop, i) => {
    const shop = stop.shop!;
    if (shop.id >= LOCAL_ID_FROM) names.push([`n${i}`, stop.name]);
    const interest =
      stop.interest === 'default' ? 'd' : stop.interest ? String(INTERESTS.indexOf(stop.interest)) : '';
    return [
      shop.id,
      hhmm(stop.at),
      stop.stay ?? 0,
      stop.walk ?? 0,
      stop.floor ?? '',
      hhmm(shopHours(shop, kioskId).close),
      stop.walkMeters != null ? Math.round(stop.walkMeters) : '',
      interest,
    ]
      .join('.')
      .replace(/\.+$/, '');
  });
  if (x.length > 0) q.set('x', x.join('_'));
  for (const [k, v] of names) q.set(k, v);
  return `${base}${base.includes('?') ? '&' : '?'}${q.toString()}`;
}
