import { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { InsaCourse, InsaDuration } from '@shared/types/insaCourse';
import type { Shop } from '@shared/types/shop';
import { isOk } from '@shared/types/result';
import iconMarker from '@renderer/assets/photos/insadong/ai/icon-marker.png';
import iconAlarm from '@renderer/assets/photos/insadong/ai/icon-alarm.png';
import { useAiStore } from '@renderer/store/aiStore';
import { useShopStore } from '@renderer/store/shopStore';
import { useDetailStore, type DetailItem } from '@renderer/store/detailStore';
import { pick, useLang } from '@renderer/lib/i18n';
import { kioskPlaceName } from '@renderer/lib/kioskName';
import { sheetText } from '@renderer/lib/loc';
import { buildAiCourseSaveUrlForQr } from '@renderer/lib/aiCourseSave';
import {
  aboutMinutesLabel,
  courseLetter,
  minutesLabel,
  partySize,
  todayIso,
} from '@renderer/lib/jejuCourse';
import {
  shopAddress,
  shopDescription,
  shopImages,
  shopName,
  shopSecondCategory,
  stripPrefix,
} from '@renderer/lib/shops';
import { useFitText } from '../fitText';
import { ScrollButtons } from '../shops/ScrollButtons';
import { CUSTOM_SECTION, localIso, localizeCoursePick, transportOf, type L8 } from './courseCopy';
import { DIFFICULTY, TEXT } from './courseResultCopy';
import { THEME_CARDS, themeTitle } from './courseThemes';
import { DwellIcon, RefreshIcon } from './CourseIcons';
import type { CourseSite } from './courseSite';
import styles from './CourseResult.module.css';

/**
 * AI 맞춤 추천 코스 — Figma 7681:59122, the redraw of 7519:75267: the same cards
 * and timeline under 실시간 / 일반 코스 tabs (no DAY pager), and a summary bar of
 * 총 소요시간 · 이동거리 · 방문 인원 · 일정.
 *
 * The routes are `POST /api/courses/recommend` (by region)'s answer, made by the
 * builder and left in the store (`insaCourse`), each normalised into {@link Stop}:
 * 실시간 코스 (scheduled from now, against opening hours — empty with a reason
 * when nothing is open) and 일반 코스 (clock-free). ONE day, walking, so there is
 * no DAY pager and no 이동수단 to report. Both tabs always show; when the API
 * says the routes are the same (`sameAsRealtime`) they list the same stops. A
 * failed call leaves the store empty and this page draws its empty state.
 *
 * ── Copy ──────────────────────────────────────────────────────────────────
 * Every string here resolves sheet-row-for-this-language → authored copy for
 * the same language → Korean (`line`, over `sheetText`). The chip answers the
 * visitor gave arrive from the store in KOREAN — that is what the API matches
 * on — so they are translated back through the builder's own chip tables
 * (`localizeCoursePick`), which guarantees the summary repeats the exact words
 * the chips showed.
 *
 * Only `TotalStayTime` exists on the 인사 tab for the summary bar today; the
 * other three labels are authored in all eight languages and step aside the
 * moment their rows land.
 */

/** One scheduled stop. */
interface Stop {
  shopId: number;
  order: number;
  /** The leg INTO this stop, as travelled: a bus or car leg has no walk of its own. */
  travelMinutes: number;
  travelKm: number;
  dwellMinutes: number;
  /** The 즐길 거리 this stop was picked for, prefix stripped. */
  category: string;
  /** `default` = a category-typical guess at the opening hours: never shown as a time. */
  hoursMethod: string;
  /** The API's own name for the stop — only for a shop the catalogue no longer holds. */
  name: string;
}

interface Day {
  day: number;
  stops: Stop[];
}

const fromInsa = (course: InsaCourse): Day[] =>
  course.spots.length === 0
    ? []
    : [
        {
          day: 1,
          stops: course.spots.map((sp) => ({
            shopId: sp.shopId,
            order: sp.order,
            travelMinutes: sp.moveMinutes,
            travelKm: sp.moveMeters / 1000,
            dwellMinutes: sp.stayMinutes,
            category: stripPrefix(sp.secondCategory),
            hoursMethod: sp.hoursMethod,
            name: sp.name,
          })),
        },
      ];

/** One card and the gap under it: what ▲/▼ scroll by. */
const CARD_PITCH = 466;

const legsKm = (stops: readonly Stop[]): number => stops.reduce((km, s) => km + s.travelKm, 0);

/** "4.2km"; legs inside a market are tens of metres, which km would round to "0.0km". */
const legDistance = (km: number): string => {
  if (km < 1) return `${Math.round(km * 1000)}m`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)}km`;
};

/** One-colour line art, painted in the site's main colour. */
function LineIcon({ src, className }: { src: string; className: string | undefined }): JSX.Element {
  return <span className={`${styles.lineIcon} ${className}`} style={{ maskImage: `url("${src}")` }} />;
}

interface Props {
  controller: KioskController;
  site: CourseSite;
}

export function CourseResult({ controller, site }: Props): JSX.Element {
  const { navigate, kioskId } = controller;
  const lang = useLang();
  const long = lang !== 'ko';
  const setResumeQuestions = useAiStore((s) => s.setResumeQuestions);
  /* Back to the questionnaire this visitor just filled in, not to the course
     picker in front of it — this page is only reached through it. */
  const goBack = (): void => {
    setResumeQuestions(true);
    navigate('ai_search', 'Back');
  };

  const entry = useAiStore((s) => s.entry);
  const courseKey = useAiStore((s) => s.course);
  const insaCourse = useAiStore((s) => s.insaCourse);
  const interests = useAiStore((s) => s.interests);
  const visitors = useAiStore((s) => s.visitors);
  const stay = useAiStore((s) => s.stay);
  const transport = transportOf(useAiStore((s) => s.transport));
  const setInsaCourse = useAiStore((s) => s.setInsaCourse);
  const isTheme = entry === 'theme';

  /* 오산>코스 결과-02 (7812:110718): the same answers asked again, with the clock as it is now. */
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async (): Promise<void> => {
    if (refreshing) return;
    setRefreshing(true);
    const res = await window.api.insaCourse.recommend({
      interests,
      duration: (stay as InsaDuration) || '2-4',
      numberOfPeople: partySize(visitors),
      startAt: localIso(new Date()),
      ...(site.asksTransport ? { transport } : {}),
    });
    setInsaCourse(isOk(res) ? res.value : null);
    setRefreshing(false);
  };

  const shops = useShopStore((s) => s.shops);
  const setDetail = useDetailStore((s) => s.setItem);

  /* 7764:9879 / 7764:9878 — 실시간 코스 is the route scheduled from now (the
     API's answer, below). 일반 코스 has its own API on the way; until then its
     tab switches to a 준비 중 note. */
  const realtimeRoute = insaCourse?.realtime;
  const generalRoute = insaCourse?.general;
  /* Nothing open now (night): open on the 일반 코스 instead of an empty list. */
  const realtimeOpen = !!realtimeRoute && realtimeRoute.available && realtimeRoute.spots.length > 0;
  const [tab, setTab] = useState<'realtime' | 'general'>(realtimeOpen || !generalRoute ? 'realtime' : 'general');
  /* Both tabs are always drawn (the frame has both). When the API reports
     `sameAsRealtime` — common for the short slots in the daytime — the 일반 코스
     simply lists the same places. */
  const tabIds: ('realtime' | 'general')[] = ['realtime', 'general'];
  const route = tab === 'general' ? generalRoute : realtimeRoute;
  const panelRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const catsRef = useRef<HTMLDivElement>(null);

  const days: Day[] = useMemo(() => (route ? fromInsa(route) : []), [route]);

  const byId = useMemo(() => new Map(shops.map((s) => [s.id, s])), [shops]);
  /* The API schedules ONE walking day, so there is no day pager. */
  const current = days[0];
  /* Memoised because `?? []` would hand out a fresh array every render, which
     re-ran the chip-label memo below on every single one. */
  const stops = useMemo(() => current?.stops ?? [], [current]);
  /* 커스텀 코스 chips are the tiles the visitor tapped. A 추천코스 has none, so
     the row is the categories of the stops on the day being shown (7519:76503). */
  const chipLabels = useMemo(() => {
    /* `interests` are the API's `N-name` codes; the label is the catalogue's own
       (localized) name for that category, taken from any shop that carries it. */
    if (interests.length > 0) {
      return interests.map((code) => {
        const shop = shops.find((sh) => sh.secondCategoryKr?.trim() === code);
        return shop ? shopSecondCategory(shop, lang) || stripPrefix(code) : stripPrefix(code);
      });
    }
    const labels: string[] = [];
    for (const stop of stops) {
      const shop = byId.get(stop.shopId);
      const label = shop
        ? shopSecondCategory(shop, lang) || stripPrefix(shop.aiCategoryKr ?? '')
        : stop.category;
      if (label && !labels.includes(label)) labels.push(label);
    }
    return labels;
  }, [interests, shops, stops, byId, lang]);
  const showChips = chipLabels.length > 0 && !(site.themeRefresh && isTheme);

  /* The bar reports the day on screen, not the whole trip — it sits directly
     above the DAY tabs and changes with them. */
  const dayTravel = stops.reduce((t, s) => t + s.travelMinutes, 0);
  const dayDwell = stops.reduce((t, s) => t + s.dwellMinutes, 0);
  /* The API's own totals win over a re-sum of the legs. */
  const totalMinutes = route?.totalMinutes || dayTravel + dayDwell;
  /* Every leg: the API's totalWalkMeters leaves out the ridden ones. */
  const dayKm = legsKm(stops);

  /** "난이도 : 쉬움", from the shop's own `difficulty` (1–3); '' without one. */
  const difficultyOf = (shop: Shop): string => {
    const { difficulty } = shop as Shop & { difficulty?: number | null };
    const grade = ([undefined, 'easy', 'normal', 'hard'] as const)[difficulty ?? 0];
    return grade
      ? `${line('Difficulty', DIFFICULTY.label)} : ${line(`Difficulty_${grade}`, DIFFICULTY[grade])}`
      : '';
  };

  /** "맛집·감성 코스 - 실시간 코스". */
  const courseLabel = (): string => {
    const card = isTheme ? THEME_CARDS.find((c) => c.key === courseKey) : undefined;
    const name = card ? themeTitle(card, lang).replace(/\s*\n\s*/g, ' ') : pick(CUSTOM_SECTION, lang);
    return `${name} - ${line(tab === 'realtime' ? 'Insa_Todo_result_Realtime' : 'Insa_Todo_result_General', TEXT[tab])}`;
  };

  /** A stop's 상세, carrying the next stop's where the site chains them. */
  const detailAt = (i: number): DetailItem | null => {
    const stop = stops[i];
    const shop = stop && byId.get(stop.shopId);
    if (!shop) return null;
    const item = site.stopDetail(shop, lang, stop.category);
    if (!site.chainStops) return item;
    const next = stops[i + 1];
    const nextItem = detailAt(i + 1);
    return {
      ...item,
      title: courseLabel(),
      ...(next &&
        nextItem && {
          courseNext: {
            dwell: `${line('TimeToAdjourn', TEXT.dwell)} : ${minutesLabel(next.dwellMinutes, lang)}`,
            difficulty: difficultyOf(byId.get(next.shopId)!),
            item: nextItem,
          },
        }),
    };
  };

  const openStop = (i: number): void => {
    const item = detailAt(i);
    if (!item) return;
    setDetail(item);
    navigate('ai_detail', 'AI 상세');
  };

  /** Sheet row for THIS language → the authored copy for it → Korean. */
  const line = (key: string, authored: L8): string => sheetText(key, lang, authored);

  useFitText(summaryRef, styles.summaryValueLong, long, 0.62, `${lang}|summary`);
  useFitText(catsRef, styles.catLong, long, 0.6, `${lang}|${chipLabels.join('|')}`);
  useFitText(panelRef, styles.nameLong, long, 0.7, `${lang}|${tab}|${stops.length}`);

  /* 7681:59372 — the scroll position is drawn on the artboard's right edge (a
     34px pill at x2128), not as a bar inside the panel. Track and thumb are
     fractions of the panel's own scroll range; null when nothing scrolls. */
  const [thumb, setThumb] = useState<{ top: number; size: number } | null>(null);
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return undefined;
    const sync = (): void => {
      const range = el.scrollHeight - el.clientHeight;
      if (range <= 1) return setThumb(null);
      const size = Math.min(1, el.clientHeight / el.scrollHeight);
      setThumb({ size, top: (el.scrollTop / range) * (1 - size) });
    };
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener('scroll', sync);
      ro.disconnect();
    };
  }, [tab, stops.length]);

  /*
   * The real direction-fe `/ai` payload, built by the shared helper rather than
   * a hand-rolled string — a scanned QR has to open the phone page, and that
   * page parses this exact contract. Built from `days`, not the day on screen,
   * so switching DAY does not change what the phone receives; the kiosk's
   * 1일차/2일차 tabs are a kiosk-side view of one trip.
   *
   * `course` is the code the PHONE titles the trip with, which is not always the
   * letter the API was asked for: 커스텀 is X, and 쇼핑·로컬 is D even though it
   * requests B — sending B made 제주's phone page call it 맛집·감성.
   */
  /* The code follows the tab on screen, and takes the other's route when that one is empty: early or
     late in the day there is no 실시간 코스, and the code vanished though 일반 had a whole course. */
  const qrRoute = stops.length > 0 ? route : tab === 'general' ? realtimeRoute : generalRoute;
  const qrValue = useMemo(
    () =>
      buildAiCourseSaveUrlForQr({
        lang,
        kioskNum: Number(kioskId.match(/\d+/)?.[0] ?? 1),
        course: entry === 'custom' ? 'X' : courseKey === 'shop' ? 'D' : courseLetter(courseKey),
        transport,
        party: partySize(visitors),
        nights: 0,
        interests,
        visitDate: todayIso(),
        days: (qrRoute ? fromInsa(qrRoute) : []).map((d) => ({
          day: d.day,
          stops: d.stops.map((stop) => ({
            shopId: stop.shopId,
            dwellMinutes: stop.dwellMinutes,
            travelMinutes: stop.travelMinutes,
            travelKm: stop.travelKm,
          })),
        })),
        totalMinutes: qrRoute?.totalMinutes ?? null,
        distanceKm: qrRoute ? qrRoute.spots.reduce((m, sp) => m + sp.moveMeters, 0) / 1000 : null,
        stay,
        travelMinutes: qrRoute ? qrRoute.spots.reduce((n, sp) => n + sp.moveMinutes, 0) : null,
        difficulty: null,
      }),
    [lang, kioskId, entry, courseKey, transport, visitors, interests, qrRoute, stay],
  );

  return (
    <site.Frame
      controller={controller}
      subtitle={line('Insa_Todo_result_Subtitle', TEXT.result)}
      strongSubtitle
      onBack={goBack}
    >
      {site.themeRefresh && isTheme && (
        <button
          type="button"
          className={styles.refreshBtn}
          onClick={() => void refresh()}
          disabled={refreshing}
          aria-label={line('Course_Refresh', TEXT.refresh)}
        >
          <RefreshIcon />
        </button>
      )}

      <p className={styles.tags}>{line('Insa_Todo_result_tags', TEXT.tags)}</p>

      {qrValue && (
        <div className={styles.qr}>
          <QRCodeSVG value={qrValue} level="M" style={{ width: '100%', height: '100%' }} />
        </div>
      )}

      <div ref={summaryRef} className={styles.summary}>
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>{line('TotalStayTime', TEXT.totalTime)}</span>
          <span className={`${styles.summaryValue} ${long ? styles.summaryValueLong : ''}`}>
            {aboutMinutesLabel(totalMinutes, lang)}
          </span>
        </div>
        <span className={styles.summaryRule} />
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>{line('Course_Distance', TEXT.distance)}</span>
          <span className={`${styles.summaryValue} ${long ? styles.summaryValueLong : ''}`}>
            {line('Course_About', TEXT.about)} {dayKm.toFixed(dayKm < 10 ? 1 : 0)}Km
          </span>
        </div>
        <span className={styles.summaryRule} />
        <div className={styles.summaryCell}>
          <span className={`${styles.summaryLabel} ${styles.summaryLabelLarge}`}>{line('Visitor_Title', TEXT.visitors)}</span>
          <span className={`${styles.summaryValue} ${long ? styles.summaryValueLong : ''}`}>
            {visitors ? localizeCoursePick(visitors, lang) : '-'}
          </span>
        </div>
        <span className={styles.summaryRule} />
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>{line('Insa_Todo_result_Schedule', TEXT.schedule)}</span>
          <span className={`${styles.summaryValue} ${long ? styles.summaryValueLong : ''}`}>
            {stay ? localizeCoursePick(stay, lang) : '-'}
          </span>
        </div>
      </div>

      {showChips && (
        <div ref={catsRef} className={styles.cats}>
          {chipLabels.map((c) => (
            <span key={c} className={`${styles.cat} ${long ? styles.catLong : ''}`}>
              {c}
            </span>
          ))}
        </div>
      )}

      <div className={`${styles.panel} ${showChips ? '' : styles.panelNoChips} ${thumb ? styles.panelFull : ''}`}>
        <div className={styles.tabs} role="tablist">
          {tabIds.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`${styles.tab} ${tab === id ? styles.tabOn : ''}`}
              onClick={() => setTab(id)}
            >
              {line(id === 'realtime' ? 'Insa_Todo_result_Realtime' : 'Insa_Todo_result_General', TEXT[id])}
            </button>
          ))}
        </div>

        <div ref={panelRef} className={styles.scroll}>
        <div className={styles.inner}>
          {/* 7681:59356 — "출발 지점 > …": the course starts at this kiosk. */}
          <div className={styles.origin}>
            {line('Insa_Todo_result_Start', TEXT.start)} &gt; {kioskPlaceName(kioskId, lang)}
          </div>

          {stops.length === 0 ? (
            <p className={styles.empty}>{line('NotAvailableTime', TEXT.notAvailable)}</p>
          ) : (
            <div className={styles.timeline}>
              <span className={styles.rail} />
              {stops.map((stop, i) => {
                const shop = byId.get(stop.shopId);
                const photo = shop ? shopImages(shop)[0] : undefined;
                const next = stops[i + 1];
                return (
                  <div key={`${stop.shopId}-${i}`} className={styles.row}>
                    <span className={styles.marker}>{i + 1}</span>
                    <button
                      type="button"
                      className={styles.card}
                      onClick={shop ? () => openStop(i) : undefined}
                      aria-disabled={shop ? undefined : true}
                    >
                      <span className={styles.cardRow}>
                        <img
                          className={styles.photo}
                          src={photo ?? site.noImage}
                          alt=""
                          draggable={false}
                          loading="lazy"
                        />
                        <span className={styles.cardBody}>
                          <span className={styles.titleRow}>
                            <span className={`${styles.name} ${long ? styles.nameLong : ''}`}>
                              {shop ? shopName(shop, lang) : stop.name || stop.category}
                            </span>
                            <span className={styles.catTag}>
                              #{shop ? shopSecondCategory(shop, lang) || stop.category : stop.category}
                            </span>
                          </span>
                          <span className={styles.desc}>{shop ? shopDescription(shop, lang) : ''}</span>
                          <span className={styles.metaRow}>
                            <LineIcon className={styles.metaIcon} src={iconMarker} />
                            <span className={styles.metaText}>{shop ? shopAddress(shop, lang) : ''}</span>
                          </span>
                          <span className={styles.hoursRow}>
                            <span className={styles.hoursCell}>
                              <LineIcon className={styles.hoursIcon} src={iconAlarm} />
                              <span className={styles.metaText}>
                                {stop.hoursMethod === 'default' ? '-' : (shop?.openTime ?? '-')}
                              </span>
                            </span>
                            <span className={styles.dwellCell}>
                              <DwellIcon className={styles.hoursIcon} />
                              <span className={styles.dwellText}>
                                {line('TimeToAdjourn', TEXT.dwell)} : {minutesLabel(stop.dwellMinutes, lang)}
                              </span>
                            </span>
                          </span>
                        </span>
                      </span>
                    </button>
                    {next && next.travelMinutes > 0 && (
                      <span className={styles.travel}>
                        <span>{minutesLabel(next.travelMinutes, lang)}</span>
                        {next.travelKm > 0 && <span>{legDistance(next.travelKm)}</span>}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        </div>
      </div>

      {thumb && (
        <div className={styles.track} aria-hidden>
          <span
            className={styles.thumb}
            style={{ top: `${thumb.top * 100}%`, height: `${thumb.size * 100}%` }}
          />
        </div>
      )}

      {stops.length > 0 && <ScrollButtons target={panelRef} step={CARD_PITCH} />}
    </site.Frame>
  );
}
