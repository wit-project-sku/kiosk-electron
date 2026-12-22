/**
 * 롯데 이벤트 (WIT-WITH 10027:1272, 2026-12-16) — the site's events from the admin's [건물 이벤트]:
 * GET /api/lotte/events?kioskId=&eventCategory= per chip, GET /api/lotte/events/{id} on a card.
 * A card opens the shared event 상세 in place of the list; 뒤로 goes 상세 → 목록 → 홈. A chip with
 * nothing under it, or no answer from the server, shows Event_None. MBTI 추천 waits for a region.
 */
import { belowModeBar, LOW_REACH_BANNER_HEIGHT } from './lowReach';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { Fragment, useEffect, useRef, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { LottePageFrame } from './LottePageFrame';
import { useLanguageStore } from '@renderer/store/languageStore';
import type { Lang } from '@renderer/lib/i18n';
import { isOk } from '@shared/types/result';
import type { LotteEvent, LotteEventCategory, LotteEventDetail } from '@shared/types/lotte';
import { lotteTitle, tcRow } from './lotteCopy';
import { lt } from './lotteText';
import { EventDetailScreen } from '@layouts/components/EventDetailScreen';
import styles from './LotteEvents.module.css';
import c from './lotteContent.module.css';
import { lotteIconUrl } from '@renderer/assets/icons/lotte';

const TITLE = '롯데 이벤트';
const arrow = lotteIconUrl('scroll-arrow');
/** ▲▼ move one card row (the grid's 864 row pitch). */
const SCROLL_STEP = 864;
/** Filter chips — the sheet's Tab_All / Event_Filter_* rows, Korean as drawn. */
const CATEGORY_TABS: ReadonlyArray<{ label: string; key: string; value: LotteEventCategory }> = [
  { label: '전체', key: 'Tab_All', value: 'ALL' },
  { label: '공연', key: 'Event_Filter_Show', value: 'SHOW' },
  { label: '전시', key: 'Event_Filter_Exhibit', value: 'EXHIBITION' },
  { label: '기타', key: 'Event_Filter_Etc', value: 'ETC' },
];
const chipLabel = (c: (typeof CATEGORY_TABS)[number], lang: Lang): string =>
  lang === 'ko' ? c.label : lt(c.key, lang, c.label);

/** The chip's events: undefined while asking, null when the server gave no answer. */
function useLotteEvents(category: LotteEventCategory): LotteEvent[] | null | undefined {
  const [state, setState] = useState<{
    category: LotteEventCategory;
    events: LotteEvent[] | null;
  } | null>(null);
  useEffect(() => {
    let live = true;
    window.api.lotte
      .getEvents(category)
      .then((res) => live && setState({ category, events: isOk(res) ? res.value : null }))
      .catch(() => live && setState({ category, events: null }));
    return () => {
      live = false;
    };
  }, [category]);
  return state?.category === category ? state.events : undefined;
}

/** The opened card's record: undefined while asking, null when gone (404) or unreachable. */
function useLotteEventDetail(eventId: number | null): LotteEventDetail | null | undefined {
  const [state, setState] = useState<{ id: number; detail: LotteEventDetail | null } | null>(null);
  useEffect(() => {
    if (eventId === null) return;
    let live = true;
    window.api.lotte
      .getEventDetail(eventId)
      .then((res) => live && setState({ id: eventId, detail: isOk(res) ? res.value : null }))
      .catch(() => live && setState({ id: eventId, detail: null }));
    return () => {
      live = false;
    };
  }, [eventId]);
  return eventId !== null && state?.id === eventId ? state.detail : undefined;
}

export function LotteEvents({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage) as Lang;
  const title = lotteTitle(TITLE, lang);
  const [category, setCategory] = useState<LotteEventCategory>('ALL');
  const events = useLotteEvents(category);
  /* E-03 이벤트 상세: the other kiosks' event detail, in place of the list — header, tab and chips
     stay. 뒤로 closes it first; a chip closes it too. */
  const [openedId, setOpenedId] = useState<number | null>(null);
  const opened = useLotteEventDetail(openedId);
  const goBack = (): void => {
    if (openedId !== null) setOpenedId(null);
    else controller.navigate('home', '뒤로');
  };
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const listRef = useRef<HTMLDivElement>(null);
  const scrollBy = (delta: number): void =>
    listRef.current?.scrollBy({ top: delta, behavior: 'smooth' });

  return (
    <LottePageFrame
      controller={controller}
      title={TITLE}
      onBack={goBack}
      subtitle={tcRow('MainButton_Event_Subtext', 'Event_Subtitle', lang)}
      bannerFallback="banner-detail"
      /* ♿: JejuEvents' shape — bar, the promo under it, header at bar + 573, the list in
         the middle, the tab row and the category chips at the foot. */
      lowReachModeBar
      lowReachBarBanner
      lowReachShift={belowModeBar(LOW_REACH_BANNER_HEIGHT)}
    >
      <div
        className={`${styles.tabs} ${lowReach ? `${styles.tabsLow} ${styles.tabsLowSingle}` : ''}`}
      >
        <button type="button" className={`${styles.tab} ${styles.tabActive}`}>
          {title}
        </button>
      </div>
      <div className={`${styles.chips} ${lowReach ? styles.chipsLow : ''}`}>
        {CATEGORY_TABS.map((c, i) => (
          <Fragment key={c.value}>
            {i > 0 && <span className={styles.chipSep}>ㅣ</span>}
            <button
              type="button"
              className={`${styles.chip} ${c.value === category ? styles.chipActive : ''}`}
              onClick={() => {
                setCategory(c.value);
                setOpenedId(null);
              }}
            >
              {chipLabel(c, lang)}
            </button>
          </Fragment>
        ))}
      </div>
      {openedId !== null ? (
        // Wrapped like JejuEvents: the detail's root is a full-artboard pointer-events:none layer.
        <div className={`${styles.detailHost} ${lowReach ? styles.detailHostLow : ''}`}>
          <EventDetailScreen
            detail={opened ?? null}
            loading={opened === undefined}
            accent="#DA291C"
          />
        </div>
      ) : events === undefined ? null : events === null || events.length === 0 ? (
        /* E-04 결과 없음 — the sheet's Event_None, 300 below the list's top; no answer reads the same. */
        <p className={`${styles.listEmpty} ${lowReach ? styles.listEmptyLow : ''}`}>
          {lt('Event_None', lang, '지금 진행 중인 이벤트가 없습니다')}
        </p>
      ) : (
        <div
          ref={listRef}
          className={`${styles.listScroll} ${lowReach ? styles.listScrollLow : ''}`}
        >
          <div className={styles.list}>
            {events.map((e) => (
              <button
                key={e.eventId}
                type="button"
                className={styles.card}
                onClick={() => setOpenedId(e.eventId)}
              >
                <span className={styles.cardThumb}>
                  {e.mainImage && <img src={e.mainImage} alt="" draggable={false} />}
                </span>
                <span className={styles.cardTitle}>{e.title}</span>
                <span
                  className={styles.cardVenue}
                  aria-label={`${lt('Event_Place', lang, '장소')} ${e.location}`}
                >
                  {e.location}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      {/* E-01: the right-hand ▲▼ of the 롯데 lists (Group 1707482778 at x2027 · y2103), on the list only. */}
      {openedId === null && events && events.length > 0 && (
        <div className={`${c.scrollBtns} ${lowReach ? c.scrollBtnsLow : ''}`}>
          <button
            type="button"
            className={c.scrollBtn}
            aria-label="위로"
            onClick={() => scrollBy(-SCROLL_STEP)}
          >
            <img
              src={arrow}
              alt=""
              className={`${c.scrollBtnImg} ${c.scrollBtnImgUp}`}
              draggable={false}
            />
          </button>
          <button
            type="button"
            className={c.scrollBtn}
            aria-label="아래로"
            onClick={() => scrollBy(SCROLL_STEP)}
          >
            <img
              src={arrow}
              alt=""
              className={`${c.scrollBtnImg} ${c.scrollBtnImgDown}`}
              draggable={false}
            />
          </button>
        </div>
      )}
    </LottePageFrame>
  );
}
