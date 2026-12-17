import { useEffect, useMemo, useRef, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { InsaCourseSet, InsaDuration } from '@shared/types/insaCourse';
import type { Shop } from '@shared/types/shop';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useAiStore } from '@renderer/store/aiStore';
import { useShopStore } from '@renderer/store/shopStore';
import { useLang, pick as pickLang } from '@renderer/lib/i18n';
import { kioskPlaceName } from '@renderer/lib/kioskName';
import { tExact } from '@renderer/lib/loc';
import { isOk } from '@shared/types/result';
import { clockLabel, minutesLabel, nowMinutes, partySize } from '@renderer/lib/jejuCourse';
import { shopSecondCategory, stripPrefix } from '@renderer/lib/shops';
import { useFitText } from '../fitText';
import {
  CUSTOM_SECTION,
  DURATION_CHIPS,
  HOURS_NOTE,
  MY_COURSE_BODY,
  MY_COURSE_SUB,
  MY_COURSE_TITLE,
  PARTY_CHIPS,
  RECOMMENDED_SECTION,
  RESET_LABEL,
  SECTION,
  START_NOTE,
  SUBMIT_LABEL,
  USED,
  courseText,
  sheetLines,
  type Chip,
} from './courseCopy';
import { ArrowIcon, RefreshIcon } from './CourseIcons';
import type { CourseSite } from './courseSite';
import { THEME_CARDS, type ThemeCard, type ThemeKey } from './courseThemes';
import styles from './CourseBuilder.module.css';

/**
 * 뭐하지 — the AI course entry of 인사동 and 혜화 (Figma page `인사동 리뉴얼`).
 *
 *   · 7519:74937  landing  — 커스텀 코스 card + four 추천코스 cards
 *   · 7519:76902  builder  — 방문 인원 / 체류 기간 + CTA (no 이동수단: the route is on foot)
 *   · 7519:74960  builder  — the same two plus 즐길 거리, taller, no banner
 *
 * Landing and builder are ONE screen with a step, the way 제주 does it
 * (JejuAiSearch), so 뒤로 from the builder returns to the cards without a
 * route change and the answers survive the trip.
 *
 * The course engine is the 지점 코스 API, `POST /api/courses/recommend` by region (see
 * InsaCourseService). One call turns the picked 관심사 and a time slot
 * (`0-2` · `2-4` · `4-6` · `6+` hours) into a 실시간 and a 일반 walking route from this kiosk;
 * there is no per-tap plan, no multi-day schedule and no 이동수단; the party
 * size travels as `numberOfPeople`. 관심사 are the shop catalogue's
 * `secondCategoryKr` strings with their number prefix (`2-화랑`, `9-카페`) — the
 * API rejects anything else, including the 30 AI categories of the old picker.
 *
 * What differs per site — the page around it, the 즐길 거리 and the cards' presets — is a
 * {@link CourseSite}.
 */

/** The notice quotes the live closing bound (the API closes at 22:00 unless a place stays open). */
const DAY_END_MIN = 21 * 60;

/** 7519:75221 · 75223 · 75227 · 75229 — the frame draws the drink tiles in lilac, apart from the food pink. */
const DRINK_COLOR = '#a9a3d9';

interface JoyTile {
  /** `N-name`, exactly as the API matches it. */
  code: string;
  color: string;
  /** A shop of this category, for its localized name. */
  shop: Shop;
}

/** `YYYY-MM-DDTHH:mm:ss` in the kiosk's own clock — the API's `startAt`. */
const localIso = (d: Date): string => {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

interface Props {
  controller: KioskController;
  site: CourseSite;
}

export function CourseBuilder({ controller, site }: Props): JSX.Element {
  const { navigate, kioskId } = controller;
  const lang = useLang();
  const long = lang !== 'ko';
  const goHome = (): void => navigate('home', 'Back');

  const setResumeQuestions = useAiStore((s) => s.setResumeQuestions);
  /**
   * The whole store as it stood when 뒤로 was pressed on the result — read ONCE,
   * before the effect below clears the flag.
   *
   * Resuming has to put the visitor back on the questions they actually filled
   * in, which means BOTH halves: the right step (a 추천코스 came through the
   * short builder, a 커스텀 through the long one) and the answers themselves.
   * Landing them on an empty builder would make 뒤로 worse than useless — and
   * on the themed route `themeKey` would be null, so the CTA would no-op.
   * Null on a fresh entry from home, which always opens the landing.
   */
  const [resumed] = useState(() => {
    const ai = useAiStore.getState();
    return ai.resumeQuestions ? ai : null;
  });
  const [step, setStep] = useState<'landing' | 'custom' | 'theme'>(
    !resumed ? 'landing' : resumed.entry === 'theme' ? 'theme' : 'custom',
  );
  // One-shot: consumed as soon as it has chosen the step above.
  useEffect(() => {
    setResumeQuestions(false);
  }, [setResumeQuestions]);
  /** Course key for the 추천코스 card that opened the short builder. */
  const [themeKey, setThemeKey] = useState<ThemeKey | null>(
    resumed?.entry === 'theme'
      ? (THEME_CARDS.find((c) => c.key === resumed.course)?.key ?? null)
      : null,
  );
  /* Answers are held as the canonical value the API takes; the chips show the
     localized text over it. 방문 인원 travels as `numberOfPeople`. */
  const [party, setParty] = useState(resumed?.visitors || '2명');
  const [duration, setDuration] = useState<InsaDuration>(
    (resumed?.stay as InsaDuration | undefined) || '2-4',
  );
  /* 즐길 거리 in tap order, as the API's `N-name` codes. */
  const [picks, setPicks] = useState<string[]>(() => resumed?.interests ?? []);
  const [busy, setBusy] = useState(false);

  const shops = useShopStore((s) => s.shops);
  const setAnswers = useAiStore((s) => s.setAnswers);
  const setInterests = useAiStore((s) => s.setInterests);
  const setCourse = useAiStore((s) => s.setCourse);
  const setEntry = useAiStore((s) => s.setEntry);
  const setInsaCourse = useAiStore((s) => s.setInsaCourse);

  const partyRef = useRef<HTMLDivElement>(null);
  const stayRef = useRef<HTMLDivElement>(null);
  const joyRef = useRef<HTMLDivElement>(null);
  const landingRef = useRef<HTMLDivElement>(null);

  /* The clock when the page opened, for the notice only; every request carries
     the clock at the moment it is sent. */
  const startMin = useRef(nowMinutes()).current;

  /**
   * The tiles: every second category the catalogue carries under a place-to-go
   * base, in base order and then by number. Read from the catalogue rather than
   * from a fixed list because the API matches the catalogue's own strings.
   */
  const tiles: JoyTile[] = useMemo(() => {
    const seen = new Map<string, JoyTile & { rank: number }>();
    for (const shop of shops) {
      const code = shop.secondCategoryKr?.trim();
      const rank = site.joyBases.findIndex((b) => b.base === shop.baseCategoryKr);
      if (!code || rank < 0 || seen.has(code)) continue;
      seen.set(code, { code, shop, color: site.drinks.includes(stripPrefix(code)) ? DRINK_COLOR : site.joyBases[rank]!.color, rank });
    }
    const num = (c: string): number => Number.parseInt(c, 10) || 0;
    return [...seen.values()].sort((x, y) => x.rank - y.rank || num(x.code) - num(y.code));
  }, [shops, site]);
  const codeByName = useMemo(() => new Map(tiles.map((t) => [stripPrefix(t.code), t.code])), [tiles]);

  /* Tell the customer display which stage is up — the landing is the tile's own
     AISearch clip, the builder is 재생조건 "뭐하지 -> 관심사 선택". */
  useEffect(() => {
    void window.api.kiosk.setScreen(step === 'landing' ? 'ai_search' : 'ai_questions');
  }, [step]);

  /**
   * A live total under the tiles ("3시간 30분 소요"): the route for the taps so
   * far, asked a moment after the last one. A failure or a stale answer simply
   * leaves the total blank — the CTA still works.
   */
  const [preview, setPreview] = useState<{ key: string; course: InsaCourseSet } | null>(null);
  const previewSeq = useRef(0);
  const previewKey = `${duration}|${party}|${picks.join(',')}`;
  useEffect(() => {
    if (step !== 'custom' || picks.length === 0) {
      setPreview(null);
      return;
    }
    const seq = ++previewSeq.current;
    const timer = setTimeout(() => {
      void window.api.insaCourse
        .recommend({
          interests: picks,
          duration,
          numberOfPeople: partySize(party),
          startAt: localIso(new Date()),
        })
        .then((res) => {
          if (previewSeq.current !== seq) return;
          setPreview(isOk(res) ? { key: previewKey, course: res.value } : null);
        });
    }, 350);
    return () => clearTimeout(timer);
  }, [step, picks, duration, party, previewKey]);

  const toggle = (code: string): void =>
    setPicks((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));

  /** Ask for the route and hand it to the result page; a failure leaves it empty there. */
  const go = async (interests: string[]): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setAnswers({ visitors: party, stay: duration, transport: '' });
    setInterests(interests);
    const res = await window.api.insaCourse.recommend({
      interests,
      duration,
      numberOfPeople: partySize(party),
      startAt: localIso(new Date()),
    });
    setInsaCourse(isOk(res) ? res.value : null);
    setBusy(false);
    navigate('ai_result', 'AI 추천');
  };

  const submit = (): Promise<void> => {
    setEntry('custom');
    setCourse('');
    return go(picks);
  };

  /* A 추천코스 card opens the short builder (7519:76902): the same two
     questions, no 즐길 거리, then the banner. The result comes from the CTA. */
  const openTheme = (card: ThemeCard): void => {
    setThemeKey(card.key);
    setEntry('theme');
    setStep('theme');
  };

  const submitTheme = (): Promise<void> => {
    if (!themeKey) return Promise.resolve();
    setCourse(themeKey);
    setEntry('theme');
    const codes = site.themePicks[themeKey]
      .map((name) => codeByName.get(name))
      .filter((c): c is string => !!c);
    return go(codes);
  };

  /* The gauge follows the 실시간 코스 (what the result opens on); at night, when
     nothing is open, it reports the 일반 코스 so the total is still a real number. */
  const previewRoute = preview && preview.key === previewKey
    ? (preview.course.realtime.available && preview.course.realtime.spots.length > 0
        ? preview.course.realtime
        : preview.course.general)
    : null;
  const total = previewRoute ? previewRoute.totalMinutes : null;

  /* `step` is in every key, and the two steps are keyed apart below: each measures its own boxes
     when it opens, and the landing's --fit does not carry over into the builder. */
  useFitText(landingRef, styles.themeTitleLong, long, 0.62, `${lang}|${step}`);
  useFitText(partyRef, styles.pillLong, long, 0.55, `${lang}|${step}`);
  useFitText(stayRef, styles.pillLong, long, 0.55, `${lang}|${step}`);
  useFitText(joyRef, styles.joyChipTextLong, long, 0.6, `${lang}|${step}|${tiles.length}`);

  const chipRow = (
    ref: React.RefObject<HTMLDivElement | null>,
    chips: Chip[],
    value: string,
    onPick: (ko: string) => void,
    fallbackWidth: number,
  ): JSX.Element => (
    <div ref={ref} className={styles.pillRow}>
      {chips.map((c) => (
        <button
          key={c.ko}
          type="button"
          style={{ width: `${c.width ?? fallbackWidth}px` }}
          className={`${styles.pill} ${long ? styles.pillLong : ''} ${value === c.ko ? styles.pillOn : ''}`}
          onClick={() => onPick(c.ko)}
        >
          {courseText(c.key, lang, c.label)}
        </button>
      ))}
    </div>
  );

  return (
    <site.Frame
      controller={controller}
      /* SubHeader_AISearch left the sheet; this page's line is Insa_Todo_Subtitle1
         ("코스를 선택해 주세요"). */
      subtitle={tExact('Insa_Todo_Subtitle1', lang)}
      onBack={step === 'landing' ? goHome : () => setStep('landing')}
      /* The tall builder runs to y3675, so it has no room for the banner. */
      showBanner={step !== 'custom'}
    >
      {step === 'landing' ? (
        <div key="landing" ref={landingRef} className={styles.landing}>
          {/* 7519:74985. The frame reads "제주 공항" — Jeju copy left in an 인사동
              frame — so the origin is this kiosk's own name instead. */}
          <p className={`${styles.landingNotice} ${long ? styles.landingNoticeLong : ''}`}>
            {(START_NOTE[lang] ?? START_NOTE.ko)!(kioskPlaceName(kioskId, lang))}
          </p>

          <div className={`${styles.label} ${styles.landingLabelCustom}`}>
            <span className={styles.bar} />
            {courseText('My_Course_Section', lang, CUSTOM_SECTION)}
          </div>

          <button type="button" className={styles.customCard} onClick={() => { setEntry('custom'); setStep('custom'); }}>
            <span className={styles.customLeft}>
              {iconUrl('course-ai') && (
                <img className={styles.customArt} src={iconUrl('course-ai')} alt="" draggable={false} />
              )}
              <span className={styles.customCopy}>
                <span className={styles.eyebrow}>{courseText('My_Course_desc1', lang, MY_COURSE_SUB)}</span>
                <span className={`${styles.customTitle} ${long ? styles.customTitleLong : ''}`}>
                  {courseText('My_Course_title', lang, MY_COURSE_TITLE)}
                </span>
                <span className={styles.customBody}>
                  {sheetLines(courseText('My_Course_desc2', lang, MY_COURSE_BODY))
                    .split('\n')
                    .map((l, i) => (
                      <span key={i} style={{ display: 'block' }}>{l}</span>
                    ))}
                </span>
              </span>
            </span>
            <ArrowIcon className={styles.customArrow} />
          </button>

          <div className={`${styles.label} ${styles.landingLabelTheme}`}>
            <span className={styles.bar} />
            {courseText('Recommended_Course_title', lang, RECOMMENDED_SECTION)}
          </div>

          {THEME_CARDS.map((card) => (
            <button
              key={card.key}
              type="button"
              className={styles.themeCard}
              style={{ left: `${card.x}px`, top: `${card.y}px` }}
              onClick={() => openTheme(card)}
            >
              {iconUrl(card.icon) && (
                <img
                  className={styles.themeArt}
                  src={iconUrl(card.icon)}
                  alt=""
                  draggable={false}
                  style={{
                    ['--art-x' as string]: `${card.art.x}px`,
                    ['--art-y' as string]: `${card.art.y}px`,
                    ['--art-w' as string]: `${card.art.w}px`,
                    ['--art-h' as string]: `${card.art.h}px`,
                  }}
                />
              )}
              <span
                className={styles.themeCopy}
                style={{
                  ['--tx' as string]: `${card.text.x}px`,
                  ['--ty' as string]: `${card.text.y}px`,
                  ['--tw' as string]: `${card.text.w}px`,
                }}
              >
                <span className={styles.eyebrow}>
                  {courseText(`Recommended_Course_${card.no}_subtitle`, lang, card.sub)}
                </span>
                <span className={`${styles.themeTitle} ${long ? styles.themeTitleLong : ''}`}>
                  {sheetLines(courseText(`Recommended_Course_${card.no}_title`, lang, card.title))
                    .split('\n')
                    .map((l, i) => (
                      <span key={i} style={{ display: 'block' }}>{l}</span>
                    ))}
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div key="builder" className={`${styles.builder} ${step === 'custom' ? styles.builderFull : ''}`}>
          {step === 'custom' && (
          <p className={`${styles.builderNotice} ${long ? styles.builderNoticeLong : ''}`}>
            {(HOURS_NOTE[lang] ?? HOURS_NOTE.ko)!(
              clockLabel(Math.max(startMin, 9 * 60)),
              clockLabel(DAY_END_MIN),
            )}
          </p>
          )}

          <section className={`${styles.section} ${styles.sectionParty}`}>
            <div className={styles.label}>
              <span className={styles.bar} />
              {courseText(SECTION.visitors.key, lang, SECTION.visitors.label, ...SECTION.visitors.also)}
            </div>
            {chipRow(partyRef, PARTY_CHIPS, party, setParty, 268)}
          </section>

          <section className={`${styles.section} ${styles.sectionStay}`}>
            <div className={styles.label}>
              <span className={styles.bar} />
              {courseText(SECTION.stay.key, lang, SECTION.stay.label, ...SECTION.stay.also)}
            </div>
            {chipRow(stayRef, DURATION_CHIPS, duration, (v) => setDuration(v as InsaDuration), 412)}
          </section>

          {step === 'custom' && (
          <section className={styles.sectionJoy}>
              <div className={styles.label}>
                <span className={styles.bar} />
                {courseText(SECTION.interests.key, lang, SECTION.interests.label, ...SECTION.interests.also)}
              </div>

              <div className={styles.joyBar}>
                {/* 7519:75162 — the chosen 체류 기간 with how many 즐길 거리 are picked. */}
                <span className={`${styles.dayTab} ${styles.dayTabOn}`}>
                  {(() => {
                    const chip = DURATION_CHIPS.find((c) => c.ko === duration) ?? DURATION_CHIPS[1]!;
                    return courseText(chip.key, lang, chip.label);
                  })()}
                  {picks.length > 0 && <span className={styles.dayCount}>{picks.length}</span>}
                </span>
                {/* 7519:75178 — clears the picks. */}
                <button
                  type="button"
                  className={styles.refreshBtn}
                  onClick={() => setPicks([])}
                  aria-label={pickLang(RESET_LABEL, lang)}
                >
                  <RefreshIcon />
                </button>
                {total != null && (
                  <span className={styles.joyTotal}>{(USED[lang] ?? USED.ko)!(minutesLabel(total, lang))}</span>
                )}
              </div>

              <div ref={joyRef} className={styles.joyGrid}>
                {tiles.map((t) => {
                  const order = picks.indexOf(t.code) + 1;
                  const picked = order > 0;
                  return (
                    <button
                      key={t.code}
                      type="button"
                      className={`${styles.joyChip} ${picked ? styles.joyChipOn : ''}`}
                      style={{ color: picked ? '#ffffff' : t.color }}
                      onClick={() => toggle(t.code)}
                    >
                      {picked && <span className={styles.joyChipBadge}>{order}</span>}
                      <span className={`${styles.joyChipText} ${long ? styles.joyChipTextLong : ''}`}>
                        {shopSecondCategory(t.shop, lang) || stripPrefix(t.code)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <button type="button" className={styles.cta} disabled={busy} onClick={step === 'custom' ? submit : submitTheme}>
            {courseText('SubmitButton', lang, SUBMIT_LABEL)}
          </button>
        </div>
      )}
    </site.Frame>
  );
}
