/**
 * '롯데' 뭐하지 — 영화 전후 코스. Figma C-01 (입력, 8768:567) and C-02 (결과, 8768:663).
 *
 * The home card keeps its '롯데' 뭐하지 look; behind it is now only the movie course: pick a
 * session, before / after / both, and party size, then get places on nearby floors that are open
 * at that time (lotteCoursePlan.ts). There is deliberately no "browse without a movie" path.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { isOk } from '@shared/types/result';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { useShopStore } from '@renderer/store/shopStore';
import { useDetailStore } from '@renderer/store/detailStore';
import type { Shop } from '@shared/types/shop';
import type { LotteCourseInterest } from '@shared/types/lotte';
import { LottePageFrame } from './LottePageFrame';
import { LotteQr } from './LotteQr';
import { LOTTE_LINKS } from './lotteLinks';
import { lotteCourseUrl } from './lotteCourseLink';
import {
  PARTY_OPTIONS,
  WHEN_OPTIONS,
  COURSE_KO,
  INTERESTS,
  MAX_INTERESTS,
  MOVIE_INTEREST,
  hasInterest,
  planCourse,
  planStay,
  courseTiles,
  courseFromServer,
  toHm,
  type CourseStop,
  type CourseWhen,
  type CourseWords,
  type Interest,
} from './lotteCoursePlan';
import { hallName, interestLabel, minutes, spanText, tc, tcRow } from './lotteCopy';
import { shopName, shopSecondCategory } from '@renderer/lib/shops';
import type { Lang } from '@renderer/lib/i18n';
import { useCinemaMovies } from './lotteLive';
import { lotteSite, type CinemaMovie } from './lotteSample';
import { lt } from './lotteText';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import ui from './lotteUi.module.css';
import s from './LotteMovieCourse.module.css';
import { useReportScreen } from './lotteScreenReport';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';
import { kioskPlaceName } from '@renderer/lib/kioskName';
import { LotteCourseResult } from './LotteCourseResult';
import c from './lotteContent.module.css';
import { withSampleHalls, type CinemaFilter } from './lotteCinemaData';
import {
  ShowtimeCards,
  ShowtimeFilters,
  useShowtimes,
  type ShowtimePick,
} from './LotteShowtimeList';
import { courseCard, shopDetail } from './lotteDetailItem';
import { useLotteNav, type CourseKeep } from './lotteNav';

const TITLE = "'롯데' 뭐하지";
/** Sessions per poster — two chips fit the 402 column. */
const SESSIONS_SHOWN = 2;
/** Posters in the card — the frame's one row of four. */
const MOVIES_SHOWN = 4;
/** The shortest stop (a 25-minute browse) plus the walks either side of it. */
const SHORTEST_BEFORE_MIN = 30;

/** By name, not index: the showtimes refresh each minute and a list position can move. */
interface Choice {
  title: string;
  start: string;
  /** From ③ 영화 상영 시간, which lists every hall: the session is the one in this hall. */
  screen?: string;
}

const nowHm = (d: Date): string =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

const KIND_KEY: Record<CourseWhen, { key: string; ko: string }> = {
  both: { key: 'Course_Result_When_Both', ko: '영화 앞뒤' },
  before: { key: 'Course_Result_When_Before', ko: '영화 보기 전' },
  after: { key: 'Course_Result_When_After', ko: '영화 본 후' },
};

const VOICE_INPUT = ['lotte.course.input'] as const;
const VOICE_RESULT = ['lotte.course.result'] as const;

export function LotteMovieCourse({ controller }: { controller: KioskController }): JSX.Element {
  const shops = useShopStore((st) => st.shops);
  const lang = useLanguageStore((st) => st.currentLanguage);
  /** Course_When_* rows, by WHEN_OPTIONS id. */
  const whenLabel = (id: CourseWhen, authored: string): string =>
    lt(`Course_When_${id === 'both' ? 'Both' : id === 'before' ? 'Before' : 'After'}`, lang, authored);
  /* Back from a row's 상세: the result as it was (lotteNav keeps it for that one trip). */
  const kept = useLotteNav((st) => st.course);
  const keepCourse = useLotteNav((st) => st.keepCourse);
  const setDetail = useDetailStore((st) => st.setItem);
  const [now] = useState(() => (kept ? new Date(kept.now) : new Date()));
  /* The planner's words in the visitor's language (Korean = COURSE_KO, unchanged). */
  const words = useMemo<CourseWords>(
    () =>
      lang === 'ko'
        ? COURSE_KO
        : {
            here: tc('Course_Here', lang),
            kiosk: tc('Course_Kiosk', lang),
            enter: tc('Course_EnterName', lang),
            arriveEarly: (n) => tc('Course_ArriveEarly', lang, { n }),
            minutes: (n) => minutes(n, lang),
            meal: tc('Course_Meal', lang),
            dinner: tc('Course_Dinner', lang),
            openUntil: (hm) => tc('Course_OpenUntil', lang, { t: hm }),
            openAfterUntil: (hm) => tc('Course_OpenAfterUntil', lang, { t: hm }),
            shopName: (s) => shopName(s, lang),
            category: (s) => shopSecondCategory(s, lang).replace(/^\d+-/, ''),
            hall: (screen) => hallName(screen, lang),
          },
    [lang],
  );
  const { movies: feed, cinemaName } = useCinemaMovies();
  /* Today's films with the sessions still to start — the course is planned around one of them. */
  const movies = useMemo<CinemaMovie[]>(
    () =>
      feed
        .map((m) => ({
          ...m,
          sessions: m.sessions.filter((x) => x.start > nowHm(now)).slice(0, SESSIONS_SHOWN),
        }))
        .filter((m) => m.sessions.length > 0)
        .slice(0, MOVIES_SHOWN),
    [feed, now],
  );
  /* ③ lists every session in every hall (상영시간 안내's list), not just the first few. */
  const allMovies = useMemo<CinemaMovie[]>(
    () =>
      withSampleHalls(feed)
        .map((m) => ({ ...m, sessions: m.sessions.filter((x) => x.start > nowHm(now)) }))
        .filter((m) => m.sessions.length > 0),
    [feed, now],
  );
  const [choice, setChoice] = useState<Choice | null>(kept?.choice ?? null);
  const [when, setWhen] = useState<CourseWhen>(kept?.when ?? 'both');
  const [party, setParty] = useState(kept?.party ?? 1);
  /** 즐길 거리 in the order tapped — at most MAX_INTERESTS, 영화 never in it. */
  const [picks, setPicks] = useState<Interest[]>(kept?.picks ?? []);
  const [result, setResult] = useState(kept != null);
  /**
   * ① 코스 유형 (10273:176017) in front of the questions; back from a 상세 skips it. 나만의 코스 →
   * 커스텀 조건 (10273:176171), 롯데 추천 코스 → its own two questions (10273:176109). The older
   * movie-first questions ('questions') stay for the way back from a 상세 until ③ is built.
   */
  const [stage, setStage] = useState<'pick' | 'questions' | 'custom' | 'showtime' | 'recommend'>(
    kept == null
      ? 'pick'
      : kept.stayCourse
        ? kept.stayCourse.mode === 'CUSTOM'
          ? 'custom'
          : 'recommend'
        : kept.choice?.screen
          ? 'showtime'
          : 'questions',
  );
  /* ② 커스텀 조건 and ③ 상영 시간 — kept here so 뒤로 from ③ finds ② as it was left (and, back
     from a 상세, the result's 뒤로 finds ③ with what built it). */
  const [custom, setCustom] = useState<CustomAnswers>(() =>
    kept?.choice?.screen
      ? { ...CUSTOM_DEFAULTS, party: kept.party, when: kept.when, picks: kept.picks }
      : kept?.stayCourse?.mode === 'CUSTOM'
        ? { ...CUSTOM_DEFAULTS, party: kept.party, movie: false, stay: kept.stay ?? 1, picks: kept.picks }
        : CUSTOM_DEFAULTS,
  );
  const [show, setShow] = useState<{ filter: CinemaFilter; picked: ShowtimePick | null }>(() => ({
    filter: 'all',
    picked:
      kept?.choice?.screen != null
        ? { title: kept.choice.title, start: kept.choice.start, screen: kept.choice.screen }
        : null,
  }));
  /* 롯데 추천 코스 (10273:176109) and its result (10273:181096) — kept here so 뒤로 from the result
     finds the two answers as they were left. */
  const [rec, setRec] = useState(() =>
    kept?.stayCourse?.mode === 'RECOMMENDED' ? { party: kept.party, stay: kept.stay ?? 1 } : { party: 1, stay: 1 },
  );
  /**
   * The course without a film — 롯데 추천 코스, or 나만의 코스 with 영화는 안 봐요: the server's
   * (POST /api/lotte/courses/recommend), or the screen's own (planStay) when it cannot be reached.
   */
  const [stayCourse, setStayCourse] = useState<CourseKeep['stayCourse'] | null>(kept?.stayCourse ?? null);
  const asking = useRef(false);
  const askStayCourse = (mode: 'RECOMMENDED' | 'CUSTOM', party: number, stay: number, interests: Interest[]): void => {
    if (asking.current) return;
    asking.current = true;
    void window.api.lotte
      .recommendCourse({
        mode,
        numberOfPeople: PEOPLE[party] ?? 2,
        duration: DURATIONS[stay] ?? '1-2',
        ...(mode === 'CUSTOM' ? { interests } : {}),
      })
      .then((res) => {
        const plan = isOk(res) ? res.value : null;
        setStayCourse(
          plan
            ? { mode, course: courseFromServer(plan, shops, words), meters: plan.totalMeters }
            : {
                mode,
                course: planStay({ shops, kioskId: controller.kioskId, stay, party, now: new Date(), interests, words }),
                meters: null,
              },
        );
      })
      .finally(() => {
        asking.current = false;
      });
  };
  const showingResult = result || stayCourse != null;
  useVoiceIntro(showingResult ? VOICE_RESULT : VOICE_INPUT);
  useReportScreen(showingResult ? 'ai_result' : 'ai_search');

  const movie = choice
    ? (choice.screen ? allMovies : movies).find((m) => m.title === choice.title)
    : undefined;
  const session =
    movie && choice
      ? movie.sessions.find(
          (x) => x.start === choice.start && (!choice.screen || x.screen === choice.screen),
        )
      : undefined;
  /**
   * Why a 즐길 거리 tile is greyed: no place of it at this site, or (once a session is picked) none
   * that fits the chosen time — the planner, asked for that one alone, cannot place it.
   */
  const blocked = useMemo(() => {
    const out = new Map<Interest, 'none' | 'closed'>();
    for (const i of INTERESTS) {
      if (i === MOVIE_INTEREST) continue;
      if (!hasInterest(shops, i)) out.set(i, 'none');
      else if (movie && session) {
        const one = planCourse({ shops, kioskId: controller.kioskId, movie, session, when, party, now, interests: [i] });
        if (one.skipped.length > 0) out.set(i, 'closed');
      }
    }
    return out;
  }, [movie, session, shops, controller.kioskId, when, party, now]);
  /** Picks still possible after the session or 언제 changed. */
  const active = picks.filter((i) => !blocked.has(i));
  const toggle = (i: Interest): void => {
    if (i === MOVIE_INTEREST || blocked.has(i)) return;
    if (active.includes(i)) setPicks(active.filter((x) => x !== i));
    else if (active.length < MAX_INTERESTS) setPicks([...active, i]);
  };
  const course = useMemo(
    () =>
      movie && session
        ? planCourse({ shops, kioskId: controller.kioskId, movie, session, when, party, now, words, interests: active })
        : null,
    // `active` is rebuilt each render; its contents are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [movie, session, shops, controller.kioskId, when, party, now, words, active.join('|')],
  );

  if (result && movie && session && course) {
    const span = [
      when !== 'after' ? tc('Course_Span_Before', lang, { t: spanText(course.beforeMinutes, lang) }) : null,
      when !== 'before' && course.afterMinutes > 0
        ? tc('Course_Span_After', lang, { t: spanText(course.afterMinutes, lang) })
        : null,
      tc('Course_OpenOnly', lang),
    ]
      .filter(Boolean)
      .join(' · ');
    const kind = tc(when === 'both' ? 'Course_Kind_Both' : when === 'before' ? 'Course_Kind_Before' : 'Course_Kind_After', lang);
    const qr = lotteCourseUrl(LOTTE_LINKS.course, {
      kioskId: controller.kioskId,
      lang,
      when,
      party,
      movie,
      session,
      course,
    });
    /* A place row opens the shop's 상세, as the 뭐먹지 · 뭐사지 rows do; 뒤로 comes back here. */
    const openShop = (shop: Shop): void => {
      if (choice) keepCourse({ choice, when, party, picks: active, now: now.getTime() });
      setDetail(shopDetail(shop, 'ai_search', TITLE, lang));
      controller.navigate('detail', '코스 상세');
    };
    /* From ③ 영화 상영 시간: the new result (10273:180313); the movie-first input keeps the old one. */
    if (choice?.screen) {
      return (
        <LotteCourseResult
          controller={controller}
          lang={lang}
          title={TITLE}
          movie={movie}
          session={session}
          course={course}
          heading={`${lt('Course_Result_Title', lang, '나만의 코스')} · ${lt(KIND_KEY[when].key, lang, KIND_KEY[when].ko)}`}
          tags={[MOVIE_INTEREST, ...active].map((i) => `#${interestLabel(i, lang)}`)}
          schedule={lt(KIND_KEY[when].key, lang, KIND_KEY[when].ko)}
          partyLabel={lt(`Visitor_${party + 1}`, lang, VISITOR_OPTIONS[party]!)}
          picks={active}
          cinemaName={lt('Cinema_Name', lang, { ko: `롯데시네마 ${cinemaName ?? lotteSite(controller.kioskId).cinema}`, en: 'LOTTE CINEMA' }, controller.kioskId)}
          originName={`${kioskPlaceName(controller.kioskId, lang)} ${tc('Course_Kiosk', lang)}`}
          qr={qr}
          onBack={() => setResult(false)}
          onRefresh={() => {
            setResult(false);
            setStage('custom');
          }}
          onOpenShop={openShop}
        />
      );
    }
    return (
      <LottePageFrame
        controller={controller}
        title={TITLE}
        subtitle={tcRow('SubHeader_AICourse', 'Course_Subtitle_Result', lang)}
        showBanner={false}
        onBack={() => setResult(false)}
      >
        <div className={ui.column}>
          <div className={ui.hero}>
            <span className={ui.heroTitle}>
              {movie.title} {session.start} · {lang === 'ko' ? PARTY_OPTIONS[party] : lt(`Visitor_${party + 1}`, lang, PARTY_OPTIONS[party]!)} · {kind}
            </span>
            <span className={ui.heroSub}>{span}</span>
            {active.length > 0 && (
              <div className={s.heroPicks}>
                {active.map((i) => (
                  <span key={i} className={s.heroPick}>
                    {interestLabel(i, lang)}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className={s.timeline}>
            {course.stops.map((stop, i) => (
              <Row
                key={`${stop.kind}-${stop.at}-${stop.name}`}
                stop={stop}
                lang={lang}
                tag={
                  stop.interest === 'default'
                    ? tc('Course_Interest_Default', lang)
                    : stop.interest
                      ? interestLabel(stop.interest, lang)
                      : null
                }
                last={i === course.stops.length - 1}
                onOpen={openShop}
                emptyAfter={
                  stop.kind === 'here' && course.emptyBefore && when !== 'after'
                    ? course.beforeMinutes < SHORTEST_BEFORE_MIN
                      ? tc('Course_NoTimeBefore', lang)
                      : tcRow('Course_None', 'Course_NoneOpenBefore', lang)
                    : null
                }
              />
            ))}
            {course.emptyAfter && when !== 'before' && (
              <div className={s.empty}>{tcRow('Course_None', 'Course_NoneOpenAfter', lang)}</div>
            )}
          </div>

          {course.skipped.length > 0 && (
            <p className={s.skipped}>
              {tc('Course_Interest_Skipped', lang, {
                list: course.skipped.map((i) => interestLabel(i, lang)).join(', '),
              })}
            </p>
          )}

          <div className={ui.qrCard}>
            <LotteQr value={qr} />
            <div className={ui.qrText}>
              <span className={ui.qrTitle}>{tc('Course_QR_Title', lang)}</span>
              <span className={ui.qrSub}>{tcRow('Course_QR', 'Course_QR_Sub', lang)}</span>
            </div>
          </div>

          <button type="button" className={ui.ctaOutline} onClick={() => setResult(false)}>
            {lt('Course_Retry', lang, '다시 고르기')}
          </button>
        </div>
      </LottePageFrame>
    );
  }

  if (stage === 'pick') {
    return <CoursePicker controller={controller} lang={lang} onPick={setStage} />;
  }
  /* 결과 · 추천 코스 (10273:181096) and 결과 · 커스텀, 영화 없음 (10273:180733). */
  if (stayCourse && (stage === 'recommend' || stage === 'custom')) {
    const isCustom = stayCourse.mode === 'CUSTOM';
    const party = isCustom ? custom.party : rec.party;
    const stay = isCustom ? custom.stay : rec.stay;
    const chosen = isCustom ? custom.picks : [];
    return (
      <LotteCourseResult
        controller={controller}
        lang={lang}
        title={TITLE}
        heading={
          isCustom
            ? lt('Course_Result_Title', lang, '나만의 코스')
            : lt('Course_Pick_Recommended_Title', lang, '롯데 추천 코스')
        }
        tags={
          isCustom
            ? chosen.map((i) => `#${interestLabel(i, lang)}`)
            : [lt('Course_Result_Tag_Popular', lang, '#많이찾는곳'), lt('Course_Result_Tag_Open', lang, '#지금영업')]
        }
        schedule={lt(`StayTime_${stay + 1}`, lang, STAY_OPTIONS[stay]!)}
        course={stayCourse.course}
        meters={stayCourse.meters}
        partyLabel={lt(`Visitor_${party + 1}`, lang, VISITOR_OPTIONS[party]!)}
        picks={chosen}
        cinemaName=""
        originName={`${kioskPlaceName(controller.kioskId, lang)} ${tc('Course_Kiosk', lang)}`}
        qr={null}
        onBack={() => setStayCourse(null)}
        onRefresh={() => setStayCourse(null)}
        onOpenShop={(shop) => {
          keepCourse({ when: 'both', party, picks: chosen, now: now.getTime(), stay, stayCourse });
          setDetail(shopDetail(shop, 'ai_search', TITLE, lang));
          controller.navigate('detail', '코스 상세');
        }}
      />
    );
  }
  if (stage === 'custom') {
    return (
      <CustomQuestions
        controller={controller}
        lang={lang}
        value={custom}
        onChange={setCustom}
        onBack={() => {
          setCustom(CUSTOM_DEFAULTS);
          setStage('pick');
        }}
        onNext={() => setStage('showtime')}
        onAsk={() => askStayCourse('CUSTOM', custom.party, custom.stay, custom.picks)}
      />
    );
  }
  if (stage === 'showtime') {
    return (
      <ShowtimeQuestion
        controller={controller}
        lang={lang}
        value={show}
        onChange={setShow}
        onBack={() => setStage('custom')}
        onNext={(picked) => {
          // ② and ③ feed the course result as it is (결과 화면 unchanged).
          setChoice(picked);
          setParty(custom.party);
          setWhen(custom.when);
          setPicks(custom.picks);
          setResult(true);
        }}
      />
    );
  }
  if (stage === 'recommend') {
    return (
      <RecommendedQuestions
        controller={controller}
        lang={lang}
        value={rec}
        onChange={setRec}
        onBack={() => {
          setRec({ party: 1, stay: 1 });
          setStage('pick');
        }}
        onNext={() => askStayCourse('RECOMMENDED', rec.party, rec.stay, [])}
      />
    );
  }

  return (
    <LottePageFrame
      controller={controller}
      title={TITLE}
      subtitle={tcRow('Course_Title', 'Course_Subtitle_Pick', lang)}
      showBanner={false}
      onBack={() => setStage('pick')}
    >
      <div className={ui.column}>
        <p className={ui.note}>
          *{lt('Cinema_Course_Guide', lang, '고른 상영 시각에 맞춰 앞뒤로 들를 곳을 짜 드립니다.')}
        </p>

        <div className={ui.card}>
          <h2 className={ui.heading}>{tc('Course_PickMovie', lang)}</h2>
          {movies.length === 0 ? (
            <span className={ui.muted}>{lt('Cinema_NoShow', lang, '오늘 남은 상영이 없습니다.')}</span>
          ) : (
            <div className={s.movies}>
              {movies.map((m) => (
                <div key={m.title} className={s.movie}>
                  {m.posterUrl ? (
                    <img src={m.posterUrl} alt="" className={s.poster} draggable={false} />
                  ) : (
                    <div className={s.poster}>{m.title}</div>
                  )}
                  <div className={s.sessions}>
                    {m.sessions.map((x) => {
                      const on = choice?.title === m.title && choice.start === x.start;
                      return (
                        <button
                          key={x.start}
                          type="button"
                          className={`${s.session} ${on ? s.sessionOn : ''}`}
                          onClick={() => setChoice({ title: m.title, start: x.start })}
                        >
                          {x.start}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={ui.card}>
          <h2 className={ui.heading}>
            {tc('Course_Interest', lang)}
            <span className={s.pickCount}>
              {tc('Course_Interest_Count', lang, { n: active.length, max: MAX_INTERESTS })}
            </span>
          </h2>
          <p className={s.pickHint}>{tc('Course_Interest_Hint', lang)}</p>
          <div className={s.tiles}>
            {INTERESTS.map((i) => {
              const order = active.indexOf(i);
              const why = blocked.get(i);
              const fixed = i === MOVIE_INTEREST;
              const cls = fixed ? s.tileFixed : why ? s.tileOff : order >= 0 ? s.tileOn : '';
              return (
                <button
                  key={i}
                  type="button"
                  className={`${s.tile} ${cls}`}
                  aria-pressed={fixed || order >= 0}
                  disabled={fixed || !!why}
                  onClick={() => toggle(i)}
                >
                  {order >= 0 && <span className={s.tileOrder}>{order + 1}</span>}
                  <span className={s.tileName}>{interestLabel(i, lang)}</span>
                  {fixed && <span className={s.tileSub}>{tc('Course_Interest_Included', lang)}</span>}
                  {why && (
                    <span className={s.tileSub}>
                      {tc(why === 'none' ? 'Course_Interest_None' : 'Course_Interest_Closed', lang)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className={ui.card}>
          <h2 className={ui.heading}>{lt('Course_When', lang, '언제 둘러볼까요?')}</h2>
          <div className={ui.choices}>
            {WHEN_OPTIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                className={`${ui.choice} ${o.id === when ? ui.choiceOn : ''}`}
                onClick={() => setWhen(o.id)}
              >
                {whenLabel(o.id, o.label)}
              </button>
            ))}
          </div>
        </div>

        <div className={ui.card}>
          <h2 className={ui.heading}>{lt('Course_People', lang, '함께하는 인원')}</h2>
          <div className={ui.choices}>
            {PARTY_OPTIONS.map((o, i) => (
              <button
                key={o}
                type="button"
                className={`${ui.choice} ${i === party ? ui.choiceOn : ''}`}
                onClick={() => setParty(i)}
              >
                {lt(`Visitor_${i + 1}`, lang, o)}
              </button>
            ))}
          </div>
        </div>

        <button type="button" className={ui.cta} disabled={!session} onClick={() => setResult(true)}>
          {lt('Course_Go', lang, '코스 추천받기')}
        </button>
      </div>
    </LottePageFrame>
  );
}

/**
 * ① 코스 유형 — Figma 10273:176017, "인사동·제주 뭐하지 첫 화면과 같은 구성 · 카드 두 장".
 * Copied from 제주's picker stage (JejuAiSearch `stage === 'pick'`): the same note, I headings and
 * 1678×482 r80 cards at the same artboard coordinates.
 *
 * 나만의 코스 opens CustomQuestions; 롯데 추천 코스 opens RecommendedQuestions.
 */
function CoursePicker({
  controller,
  lang,
  onPick,
}: {
  controller: KioskController;
  lang: Lang;
  onPick: (stage: 'custom' | 'recommend') => void;
}): JSX.Element {
  const arrow = lotteIconUrl('arrow-course-90');
  const card = (key: 'Custom' | 'Recommended', art: string, sub: string, title: string, desc: string): JSX.Element => {
    const src = lotteIconUrl(art);
    const name = lt(`Course_Pick_${key}_Title`, lang, title);
    return (
      <button
        type="button"
        className={key === 'Custom' ? `${s.pickCard} ${s.pickCardCustom}` : `${s.pickCard} ${s.pickCardRecommended}`}
        onClick={() => onPick(key === 'Custom' ? 'custom' : 'recommend')}
        data-voice-label={name}
      >
        {src && <img src={src} alt="" className={s.pickArt} draggable={false} />}
        <span className={s.pickText}>
          <span className={s.pickSub}>{lt(`Course_Pick_${key}_Sub`, lang, sub)}</span>
          <span className={s.pickTitle}>{name}</span>
          <span className={s.pickDesc}>{lt(`Course_Pick_${key}_Desc`, lang, desc).replace(/\\n/g, '\n')}</span>
        </span>
        {arrow && <img src={arrow} alt="" className={s.pickArrow} draggable={false} />}
      </button>
    );
  };
  return (
    <LottePageFrame
      controller={controller}
      title={TITLE}
      subtitle={lt('Course_Pick_Subtitle', lang, '코스를 선택해 주세요')}
    >
      <div className={s.pickRoot} data-lang={lang}>
        <p className={s.pickNote}>{lt('Course_Pick_Note', lang, '*모든 코스는 롯데월드몰 키오스크 위치에서 출발합니다.', controller.kioskId)}</p>
        <p className={`${s.pickHead} ${s.pickHeadCustom}`}>
          <span className={s.pickBar} />
          {lt('Course_Pick_Custom_Head', lang, '커스텀 코스')}
        </p>
        {card(
          'Custom',
          'course-custom',
          '원하는 대로 골라 만드는',
          '나만의 코스',
          '인원·즐길 거리를 고르고, 보실 영화가 있으면\n상영 시간에 맞춰 앞뒤 코스를 추천해 드려요',
        )}
        <p className={`${s.pickHead} ${s.pickHeadRecommended}`}>
          <span className={s.pickBar} />
          {lt('Course_Pick_Recommended_Head', lang, '추천 코스')}
        </p>
        {card(
          'Recommended',
          'course-recommended',
          '인원과 시간만 고르면 되는',
          '롯데 추천 코스',
          '지금 문을 연 곳으로\n한 바퀴 코스를 추천해 드려요',
        )}
      </div>
    </LottePageFrame>
  );
}

/** 머무를 시간 — the sheet's StayTime_1..4 (Korean as the frame draws them). */
const STAY_OPTIONS = ['1시간 이내', '1 ~ 2시간', '2 ~ 3시간', '3시간 이상'] as const;
/** 방문 인원 as the frame draws it — Visitor_1..4 in the sheet. */
const VISITOR_OPTIONS = ['혼자', '2명', '3 ~ 4명', '5명 이상'] as const;
/** What each 방문 인원 chip sends as numberOfPeople (3명부터 끼니 자리가 10분 길다). */
const PEOPLE = [1, 2, 3, 5] as const;
/** What each 머무를 시간 chip sends as duration. */
const DURATIONS = ['0-1', '1-2', '2-3', '3+'] as const;

/**
 * 추천 코스 조건 — Figma 10273:176109: 방문 인원 · 머무를 시간 only (no 즐길 거리, no film), each
 * with a default (2명 · 1 ~ 2시간) so 코스 추천받기 is always on.
 *
 * The result it leads to ("인사동·제주와 같음") has no Lotte frame yet, so 코스 추천받기 does not
 * go anywhere for now.
 */
function RecommendedQuestions({
  controller,
  lang,
  value,
  onChange,
  onBack,
  onNext,
}: {
  controller: KioskController;
  lang: Lang;
  value: { party: number; stay: number };
  onChange: (v: { party: number; stay: number }) => void;
  onBack: () => void;
  onNext: () => void;
}): JSX.Element {
  const { party, stay } = value;
  const setParty = (p: number): void => onChange({ ...value, party: p });
  const setStay = (st: number): void => onChange({ ...value, stay: st });
  const row = (
    kind: 'party' | 'stay',
    head: string,
    labels: readonly string[],
    value: number,
    set: (i: number) => void,
  ): JSX.Element => (
    <div className={kind === 'party' ? `${s.recGroup} ${s.recGroupParty}` : `${s.recGroup} ${s.recGroupStay}`}>
      <p className={s.pickHeadInline}>
        <span className={s.pickBar} />
        {head}
      </p>
      <div className={s.recChips}>
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            className={i === value ? `${s.recChip} ${s.recChipOn}` : s.recChip}
            aria-pressed={i === value}
            onClick={() => set(i)}
          >
            {lt(`${kind === 'party' ? 'Visitor' : 'StayTime'}_${i + 1}`, lang, label)}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <LottePageFrame
      controller={controller}
      title={TITLE}
      subtitle={lt('Course_Recommend_Subtitle', lang, '각 카테고리를 선택해 주세요')}
      onBack={onBack}
    >
      <div className={s.pickRoot} data-lang={lang}>
        {row('party', lt('Visitor_Title', lang, '방문 인원'), VISITOR_OPTIONS, party, setParty)}
        {row('stay', lt('StayTime_Title', lang, '머무를 시간'), STAY_OPTIONS, stay, setStay)}
        <button type="button" className={s.recCta} onClick={onNext}>
          {lt('Course_Recommend_Cta', lang, '코스 추천받기')}
        </button>
      </div>
    </LottePageFrame>
  );
}

/**
 * ② 커스텀 조건 — Figma 10273:176171 (영화도 볼래요) and 10273:176288 (영화는 안 봐요).
 * 방문 인원 · 영화도 보실 건가요? · then 둘러볼 때 (with a film) or 머무를 시간 (without) in the same
 * row, and 즐길 거리 (up to three, in tap order). Every question has a default, so the button is
 * always on: "다음 · 상영 시간 고르기" with a film, "코스 추천받기" without.
 *
 * 다음 opens ③ 영화 상영 시간; 코스 추천받기 (no film) asks the server for the course (10273:180733).
 */
interface CustomAnswers {
  party: number;
  movie: boolean;
  when: CourseWhen;
  stay: number;
  picks: Interest[];
}
const CUSTOM_DEFAULTS: CustomAnswers = { party: 1, movie: true, when: 'both', stay: 1, picks: [] };

function CustomQuestions({
  controller,
  lang,
  value,
  onChange,
  onBack,
  onNext,
  onAsk,
}: {
  controller: KioskController;
  lang: Lang;
  value: CustomAnswers;
  onChange: (v: CustomAnswers) => void;
  onBack: () => void;
  onNext: () => void;
  /** 영화는 안 봐요 → 코스 추천받기. */
  onAsk: () => void;
}): JSX.Element {
  const { party, movie, when, stay, picks } = value;
  const set =
    <K extends keyof CustomAnswers>(key: K) =>
    (v: CustomAnswers[K]): void =>
      onChange({ ...value, [key]: v });
  const setParty = set('party');
  const setMovie = set('movie');
  const setWhen = set('when');
  const setStay = set('stay');
  const setPicks = set('picks');
  /* 즐길 거리 tiles from GET /api/lotte/courses/interests, asked once each time this screen opens
     (a pick does not change the others). In the server's order; enabled=false (no shop, or all
     closed now) is dimmed and cannot be picked. Until it answers, or when it fails, every tile is on. */
  const [server, setServer] = useState<readonly LotteCourseInterest[] | null>(null);
  useEffect(() => {
    let live = true;
    void window.api.lotte.getCourseInterests().then((res) => {
      if (live && isOk(res)) setServer(res.value);
    });
    return () => {
      live = false;
    };
  }, []);
  const tiles = useMemo(() => courseTiles(server), [server]);
  const none = useMemo(() => new Set(tiles.filter((t) => t.off).map((t) => t.interest)), [tiles]);
  const active = picks.filter((i) => !none.has(i));
  const toggle = (i: Interest): void => {
    if (none.has(i)) return;
    if (active.includes(i)) setPicks(active.filter((x) => x !== i));
    else if (active.length < MAX_INTERESTS) setPicks([...active, i]);
  };
  const head = (text: string, extra?: JSX.Element): JSX.Element => (
    <p className={s.pickHeadInline}>
      <span className={s.pickBar} />
      {text}
      {extra}
    </p>
  );
  const chips = (
    labels: readonly string[],
    value: number,
    set: (i: number) => void,
    width: 'four' | 'three' | 'two',
  ): JSX.Element => (
    <div className={s.recChips}>
      {labels.map((label, i) => (
        <button
          key={label}
          type="button"
          className={`${s.recChip} ${s[`chip_${width}`]} ${i === value ? s.recChipOn : ''}`}
          aria-pressed={i === value}
          onClick={() => set(i)}
        >
          {label}
        </button>
      ))}
    </div>
  );
  const visitors = VISITOR_OPTIONS.map((o, i) => lt(`Visitor_${i + 1}`, lang, o));
  const stays = STAY_OPTIONS.map((o, i) => lt(`StayTime_${i + 1}`, lang, o));
  const whens = WHEN_OPTIONS.map((o) =>
    lt(`Course_When_${o.id === 'both' ? 'Both' : o.id === 'before' ? 'Before' : 'After'}`, lang, o.label),
  );
  return (
    <LottePageFrame
      controller={controller}
      title={TITLE}
      subtitle={lt('Course_Recommend_Subtitle', lang, '각 카테고리를 선택해 주세요')}
      onBack={onBack}
    >
      <div className={s.pickRoot} data-lang={lang}>
        <p className={`${s.pickNote} ${s.customNote}`}>
          {movie
            ? lt('Course_Custom_Note_Movie', lang, '*영화를 보시면 상영 시간에 맞춰 앞뒤 코스를 추천해 드려요.')
            : lt('Course_Custom_Note_NoMovie', lang, '*지금 문을 연 곳으로 코스를 추천해 드려요.')}
        </p>
        <div className={`${s.recGroup} ${s.customRow1}`}>
          {head(lt('Visitor_Title', lang, '방문 인원'))}
          {chips(visitors, party, setParty, 'four')}
        </div>
        <div className={`${s.recGroup} ${s.customRow2}`}>
          {head(lt('Course_Custom_Movie', lang, '영화도 보실 건가요?'))}
          {chips(
            [lt('Course_Custom_Movie_Yes', lang, '영화도 볼래요'), lt('Course_Custom_Movie_No', lang, '영화는 안 봐요')],
            movie ? 0 : 1,
            (i) => setMovie(i === 0),
            'two',
          )}
        </div>
        <div className={`${s.recGroup} ${s.customRow3}`}>
          {movie ? (
            <>
              {head(lt('Course_Custom_When', lang, '둘러볼 때'))}
              {chips(whens, WHEN_OPTIONS.findIndex((o) => o.id === when), (i) => setWhen(WHEN_OPTIONS[i]!.id), 'three')}
            </>
          ) : (
            <>
              {head(lt('StayTime_Title', lang, '머무를 시간'))}
              {chips(stays, stay, setStay, 'four')}
            </>
          )}
        </div>
        <div className={`${s.recGroup} ${s.customRow4}`}>
          {head(
            interestHead(lang),
            <span className={s.customCount}>
              {tc('Course_Interest_Count', lang, { n: active.length, max: MAX_INTERESTS })}
            </span>,
          )}
          <div className={s.customTiles}>
            {tiles.map(({ interest: i, off }) => {
              const order = active.indexOf(i);
              return (
                <button
                  key={i}
                  type="button"
                  className={`${s.customTile} ${order >= 0 ? s.customTileOn : ''} ${off ? s.customTileOff : ''}`}
                  aria-pressed={order >= 0}
                  disabled={off}
                  onClick={() => toggle(i)}
                >
                  {order >= 0 && <span className={s.customOrder}>{order + 1}</span>}
                  {interestLabel(i, lang)}
                </button>
              );
            })}
          </div>
        </div>
        <button
          type="button"
          className={`${s.recCta} ${s.customCta}`}
          onClick={movie ? onNext : onAsk}
        >
          {movie ? (
            <>
              {lt('Course_Custom_Next', lang, '다음')}
              <span className={s.customCtaSub}>{lt('Course_Custom_Next_Sub', lang, '상영 시간 고르기')}</span>
            </>
          ) : (
            lt('Course_Recommend_Cta', lang, '코스 추천받기')
          )}
        </button>
      </div>
    </LottePageFrame>
  );
}

/**
 * ③ 영화 상영 시간 — Figma 10273:176405: 상영시간 안내's chips, movie cards and hall rows
 * (LotteShowtimeList), the top movie's first session already chosen. The button names what the
 * course is built around — "코스 추천받기 · 예시 영화 A 14:50 · 5관". 뒤로 → ② as it was left.
 *
 * 코스 추천받기 opens the course result for that session with ②'s 인원 · 둘러볼 때 · 즐길 거리.
 */
function ShowtimeQuestion({
  controller,
  lang,
  value,
  onChange,
  onBack,
  onNext,
}: {
  controller: KioskController;
  lang: Lang;
  value: { filter: CinemaFilter; picked: ShowtimePick | null };
  onChange: (v: { filter: CinemaFilter; picked: ShowtimePick | null }) => void;
  onBack: () => void;
  onNext: (picked: ShowtimePick) => void;
}): JSX.Element {
  const { movies, cinemaName, chosen } = useShowtimes(value.filter, value.picked);
  const site = lotteSite(controller.kioskId);
  return (
    <LottePageFrame
      controller={controller}
      title={TITLE}
      subtitle={lt('Course_Showtime_Subtitle', lang, '보실 영화와 상영 시간을 골라 주세요')}
      onBack={onBack}
    >
      <div className={`${c.body} ${s.showBody}`}>
        <div className={c.cinemaHead}>
          <span className={c.cinemaName}>
            {lt(
              'Cinema_Name',
              lang,
              { ko: `롯데시네마 ${cinemaName ?? site.cinema}`, en: 'LOTTE CINEMA' },
              controller.kioskId,
            )}
          </span>
        </div>
        <ShowtimeFilters
          lang={lang}
          value={value.filter}
          onChange={(filter) => onChange({ ...value, filter })}
        />
        <div className={`${c.scroll} ${s.showScroll}`}>
          <ShowtimeCards
            lang={lang}
            movies={movies}
            chosen={chosen}
            onPick={(picked) => onChange({ ...value, picked })}
          />
        </div>
      </div>
      <div className={s.showFade} />
      <button
        type="button"
        className={`${s.recCta} ${s.customCta} ${s.showCta}`}
        disabled={!chosen}
        onClick={() => chosen && onNext(chosen)}
      >
        {lt('Course_Recommend_Cta', lang, '코스 추천받기')}
        {chosen && (
          <span className={s.customCtaSub}>
            {chosen.title} {chosen.start} · {hallName(chosen.screen, lang)}
          </span>
        )}
      </button>
    </LottePageFrame>
  );
}

/** 즐길 거리 — the frame's heading; other languages keep the course's own row. */
const interestHead = (lang: Lang): string =>
  lang === 'ko' ? '즐길 거리' : lt('Course_Custom_Interest', lang, tc('Course_Interest', lang));

function Row({
  stop,
  lang,
  tag,
  last,
  emptyAfter,
  onOpen,
}: {
  stop: CourseStop;
  lang: Lang;
  /** Which 즐길 거리 (or 기본 코스) put this place in; null when nothing was picked. */
  tag: string | null;
  last: boolean;
  /** Line under '지금 여기' when the before-half found nothing, saying why. */
  emptyAfter: string | null;
  /** A place row's tap: that shop's 상세. */
  onOpen: (shop: Shop) => void;
}): JSX.Element {
  const place = stop.kind === 'place';
  const shop = place ? stop.shop : undefined;
  const card = shop ? courseCard(shop, lang) : null;
  const badge =
    stop.kind === 'here' ? '★' : stop.kind === 'movie' ? '▶' : (stop.floor ?? tc('Course_EnterShort', lang));
  const walk = stop.walk != null ? tcRow('Course_Walk', 'Course_Walk_Short', lang, { n: stop.walk }) : null;
  const inner = (
    <>
      <span className={`${s.time} ${place ? s.timeRed : ''}`}>{toHm(stop.at)}</span>
      <span className={`${s.badge} ${place ? s.badgeRose : ''}`}>{badge}</span>
      <span className={s.body}>
        <span className={s.name}>{stop.name}</span>
        {card?.line && <span className={s.desc}>{card.line}</span>}
        <span className={s.detail}>{stop.detail}</span>
        {stop.open && <span className={s.open}>{stop.open}</span>}
      </span>
      {(tag || walk) && (
        <span className={s.chips}>
          {tag && <span className={ui.chipRose}>{tag}</span>}
          {walk && <span className={ui.chipGrey}>{walk}</span>}
        </span>
      )}
      {card?.photo && <img src={card.photo} alt="" className={s.thumb} draggable={false} />}
      {!last && <span className={s.line} />}
    </>
  );
  return (
    <>
      {shop ? (
        <button
          type="button"
          className={`${s.row} ${s.rowPlace}`}
          data-stop="place"
          data-name={shopName(shop, lang)}
          onClick={() => onOpen(shop)}
        >
          {inner}
        </button>
      ) : (
        <div className={s.row} data-stop={stop.kind}>
          {inner}
        </div>
      )}
      {emptyAfter && <div className={s.empty}>{emptyAfter}</div>}
    </>
  );
}
