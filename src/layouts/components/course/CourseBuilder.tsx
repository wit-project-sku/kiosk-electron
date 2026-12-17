import { useEffect, useMemo, useRef, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { CourseTransport, InsaCourseSet, InsaDuration } from '@shared/types/insaCourse';
import type { Shop } from '@shared/types/shop';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useAiStore } from '@renderer/store/aiStore';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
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
  NEXT_LABEL,
  PARTY_CHIPS,
  RECOMMENDED_SECTION,
  RESET_LABEL,
  SECTION,
  START_NOTE,
  SUBMIT_LABEL,
  TRANSPORT_CHIPS,
  USED,
  VISITORS_UNIT,
  bareParty,
  breakAfterSlash,
  courseText,
  localIso,
  sheetLines,
  transportOf,
  type Chip,
} from './courseCopy';
import { ArrowIcon, RefreshIcon } from './CourseIcons';
import type { CourseSite } from './courseSite';
import { THEME_CARDS, themeTitle, type ThemeCard, type ThemeKey } from './courseThemes';
import { useJoyGrow, useThemeGrow } from './useCourseGrow';
import styles from './CourseBuilder.module.css';

/**
 * 뭐하지 — the AI course entry of 인사동, 혜화 and 오색시장 (Figma page `인사동 리뉴얼`).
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
 * there is no per-tap plan and no multi-day schedule; 이동수단 is asked only where the
 * site does (오색시장, whose sights are 1–6 km out); the party size travels as `numberOfPeople`. 관심사 are the shop catalogue's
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
  /* A 추천코스's own categories are not the visitor's picks: the 커스텀 builder starts clean. */
  const [picks, setPicks] = useState<string[]>(() =>
    resumed?.entry === 'custom' ? resumed.interests : [],
  );
  const [transport, setTransport] = useState<CourseTransport>(() => transportOf(resumed?.transport));
  /* ♿ in two pages: the questions, then the 즐길 거리. Back from a result opens the second. */
  const low = useAccessibilityStore((s) => s.lowReach);
  const twoPages = low && !!site.lowTwoPages;
  const [onJoyPage, setOnJoyPage] = useState(resumed?.entry === 'custom');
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
  const transportRef = useRef<HTMLDivElement>(null);
  const builderRef = useRef<HTMLDivElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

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
  /* On foot the API needs no 이동수단. */
  const travel = useMemo(
    () => (site.asksTransport ? { transport } : {}),
    [site.asksTransport, transport],
  );
  const previewKey = `${duration}|${party}|${transport}|${picks.join(',')}`;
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
          ...travel,
        })
        .then((res) => {
          if (previewSeq.current !== seq) return;
          setPreview(isOk(res) ? { key: previewKey, course: res.value } : null);
        });
    }, 350);
    return () => clearTimeout(timer);
  }, [step, picks, duration, party, travel, previewKey]);

  const toggle = (code: string): void =>
    setPicks((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));

  /** Ask for the route and hand it to the result page; a failure leaves it empty there. */
  const go = async (interests: string[]): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setAnswers({ visitors: party, stay: duration, transport: site.asksTransport ? transport : '' });
    setInterests(interests);
    const res = await window.api.insaCourse.recommend({
      interests,
      duration,
      numberOfPeople: partySize(party),
      startAt: localIso(new Date()),
      ...travel,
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
      .map((name) => (/^\d+-/.test(name) ? name : codeByName.get(name)))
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

  const custom = step === 'custom';
  /** Which page of the 커스텀 builder is up; one page shows both halves. */
  const showsQuestions = !custom || !twoPages || !onJoyPage;
  const showsJoy = custom && (!twoPages || onJoyPage);
  const layout = `${lang}|${step}|${onJoyPage}`;

  /* `layout` is in every key, and the two steps are keyed apart below: each measures its own boxes
     when it opens, and the landing's --fit does not carry over into the builder. */
  useFitText(landingRef, styles.themeTitleLong, long, 0.62, layout);
  useThemeGrow(landingRef, styles.themeCopy, long, low, layout);
  useFitText(noticeRef, styles.builderNoticeLong, long, 0.5, layout);
  useFitText(partyRef, styles.pillLong, long, 0.55, layout);
  useFitText(stayRef, styles.pillLong, long, 0.55, layout);
  useFitText(transportRef, styles.pillLong, long, 0.55, layout);
  /* A word longer than any tile shrinks on its own instead of taking every tile down with it. */
  useFitText(joyRef, styles.joyChipTextLong, long, 0.6, `${layout}|${tiles.length}`, 'both', 0.45);
  useJoyGrow(joyRef, builderRef, long, tiles.length, layout);

  const joyLabel = (
    <div className={styles.label}>
      <span className={styles.bar} />
      {courseText(SECTION.interests.key, lang, SECTION.interests.label, ...SECTION.interests.also)}
    </div>
  );

  const cjk = lang === 'ja' || lang === 'zh' ? styles.cjk : '';
  const builderClass = [
    styles.builder,
    cjk,
    site.asksTransport && styles.withTransport,
    custom && !twoPages && styles.builderFull,
    twoPages && (custom && onJoyPage ? styles.lowJoy : styles.lowQuestions),
  ];

  const startNote = site.startNoteKey ? tExact(site.startNoteKey, lang) : '';

  const goBack = (): void => {
    if (step === 'landing') goHome();
    else if (custom && twoPages && onJoyPage) setOnJoyPage(false);
    else {
      setOnJoyPage(false);
      setStep('landing');
    }
  };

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
          {site.bareParty && chips === PARTY_CHIPS
            ? bareParty(c.ko)
            : courseText(c.key, lang, c.label)}
        </button>
      ))}
    </div>
  );

  return (
    <site.Frame
      controller={controller}
      /* SubHeader_AISearch left the sheet; this page's line is Insa_Todo_Subtitle1
         ("코스를 선택해 주세요"). */
      subtitle={tExact(site.subtitleKey ?? 'Insa_Todo_Subtitle1', lang)}
      onBack={goBack}
      /* The tall builder runs to y3675, so it has no room for the banner. */
      showBanner={!custom || twoPages}
    >
      {step === 'landing' ? (
        <div key="landing" ref={landingRef} className={styles.landing}>
          {/* 7519:74985. The frame reads "제주 공항" — Jeju copy left in an 인사동
              frame — so the origin is this kiosk's own name instead. */}
          <p className={`${styles.landingNotice} ${long ? styles.landingNoticeLong : ''}`}>
            {startNote
              ? `*${startNote}`
              : (START_NOTE[lang] ?? START_NOTE.ko)!(kioskPlaceName(kioskId, lang))}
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
              style={{ left: `${card.x}px`, top: `calc(${card.y}px + ${card.y > THEME_CARDS[0]!.y ? 'var(--theme-grow, 0px)' : '0px'})` }}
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
                  {themeTitle(card, lang)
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
        <div key="builder" ref={builderRef} className={builderClass.filter(Boolean).join(' ')}>
          {(custom || twoPages) && (
          <p ref={noticeRef} className={`${styles.builderNotice} ${long ? styles.builderNoticeLong : ''}`}>
            {(HOURS_NOTE[lang] ?? HOURS_NOTE.ko)!(
              clockLabel(Math.max(startMin, 9 * 60)),
              clockLabel(DAY_END_MIN),
            )}
          </p>
          )}

          {showsQuestions && (
          <>
          <section className={`${styles.section} ${styles.sectionParty}`}>
            <div className={styles.label}>
              <span className={styles.bar} />
              {courseText(SECTION.visitors.key, lang, SECTION.visitors.label, ...SECTION.visitors.also) +
                (site.bareParty ? (pickLang(VISITORS_UNIT, lang) ?? '') : '')}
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

          {site.asksTransport && (
            <section className={`${styles.section} ${styles.sectionTransport}`}>
              <div className={styles.label}>
                <span className={styles.bar} />
                {courseText(SECTION.transport.key, lang, SECTION.transport.label)}
              </div>
              {chipRow(transportRef, TRANSPORT_CHIPS, transport, (v) => setTransport(transportOf(v)), 412)}
            </section>
          )}
          </>
          )}

          {showsJoy && (
          <section className={styles.sectionJoy}>
              {!twoPages && joyLabel}

              <div className={styles.joyBar}>
                {/* 7878:45920 sets the label in the bar. */}
                {twoPages && joyLabel}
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

              <div ref={joyRef} className={`${styles.joyGrid} ${long ? styles.joyGridLong : ''}`}>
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
                        {breakAfterSlash(shopSecondCategory(t.shop, lang) || stripPrefix(t.code))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {custom && !showsJoy ? (
            <button type="button" className={styles.cta} onClick={() => setOnJoyPage(true)}>
              {pickLang(NEXT_LABEL, lang)}
            </button>
          ) : (
            <button type="button" className={styles.cta} disabled={busy} onClick={custom ? submit : submitTheme}>
              {courseText('SubmitButton', lang, SUBMIT_LABEL)}
            </button>
          )}
        </div>
      )}
    </site.Frame>
  );
}
