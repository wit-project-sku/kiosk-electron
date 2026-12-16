/**
 * 롯데 이벤트 — the 제주 이벤트 list and chips, fed by the admin web (GET /api/lotte/events). The
 * rows and the detail are the same shapes as the other venues' events, so a card opens the shared
 * EventDetailScreen (photo · info rows · 오시는 길 map) in place, as 제주 does. MBTI 추천 waits
 * for a server region.
 */
import { belowModeBar, LOW_REACH_BANNER_HEIGHT } from './lowReach';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { Fragment, useEffect, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { isOk } from '@shared/types/result';
import type { EventCategory, EventItem } from '@shared/types/events';
import { EventDetailScreen } from '@layouts/components/EventDetailScreen';
import { LottePageFrame } from './LottePageFrame';
import { useLanguageStore } from '@renderer/store/languageStore';
import type { Lang } from '@renderer/lib/i18n';
import { lotteTitle, tcRow } from './lotteCopy';
import { lt } from './lotteText';
import styles from './LotteEvents.module.css';

const TITLE = '롯데 이벤트';
/** 롯데's red — the detail page's accent, as 제주 passes its orange. */
const ACCENT = '#DA291C';
/** Filter chips — the sheet's Tab_All / Event_Filter_* rows, Korean as drawn. 기타 = 공연·전시 밖 전부 (server rule). */
const CATEGORY_TABS: ReadonlyArray<{ label: string; key: string; value: EventCategory }> = [
  { label: '전체', key: 'Tab_All', value: 'ALL' },
  { label: '공연', key: 'Event_Filter_Show', value: 'SHOW' },
  { label: '전시', key: 'Event_Filter_Exhibit', value: 'EXHIBITION' },
  { label: '기타', key: 'Event_Filter_Etc', value: 'ETC' },
];
const chipLabel = (c: (typeof CATEGORY_TABS)[number], lang: Lang): string =>
  lang === 'ko' ? c.label : lt(c.key, lang, c.label);

/** This kiosk's events for a chip; [] while loading or when the server could not be reached. */
function useLotteEvents(category: EventCategory): { items: EventItem[]; loaded: boolean } {
  const [state, setState] = useState<{ items: EventItem[]; loaded: boolean }>({
    items: [],
    loaded: false,
  });
  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loaded: false }));
    void window.api.lotte
      .getEvents(category)
      .then((res) => {
        if (!cancelled) setState({ items: isOk(res) && res.value ? res.value : [], loaded: true });
      })
      .catch(() => {
        if (!cancelled) setState({ items: [], loaded: true });
      });
    return () => {
      cancelled = true;
    };
  }, [category]);
  return state;
}

export function LotteEvents({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage) as Lang;
  const title = lotteTitle(TITLE, lang);
  const [category, setCategory] = useState<EventCategory>('ALL');
  const [detailId, setDetailId] = useState<number | null>(null);
  const { items, loaded } = useLotteEvents(category);
  const selectCategory = (value: EventCategory): void => {
    setCategory(value);
    setDetailId(null);
  };
  // Back closes an open event first; from the list it leaves the screen.
  const goBack = (): void => {
    if (detailId !== null) setDetailId(null);
    else controller.navigate('home', '뒤로');
  };
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  return (
    <LottePageFrame
      controller={controller}
      title={TITLE}
      subtitle={tcRow('MainButton_Event_Subtext', 'Event_Subtitle', lang)}
      bannerFallback="banner-detail"
      /* ♿: JejuEvents' shape — bar, the promo under it, header at bar + 573, the list in
         the middle, the tab row and the category chips at the foot. */
      lowReachModeBar
      lowReachBarBanner
      lowReachShift={belowModeBar(LOW_REACH_BANNER_HEIGHT)}
      onBack={goBack}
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
              onClick={() => selectCategory(c.value)}
            >
              {chipLabel(c, lang)}
            </button>
          </Fragment>
        ))}
      </div>
      {detailId !== null ? (
        // Wrapped like 제주's: the shared page's root is a full-artboard pointer-events:none layer.
        <div className={`${styles.detailHost} ${lowReach ? styles.detailHostLow : ''}`}>
          <EventDetailScreen eventId={detailId} accent={ACCENT} source="lotte" />
        </div>
      ) : (
        <div className={`${styles.listScroll} ${lowReach ? styles.listScrollLow : ''}`}>
          <div className={styles.list}>
            {items.map((e) => (
              <button
                key={e.eventId}
                type="button"
                className={styles.card}
                onClick={() => setDetailId(e.eventId)}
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
          {/* A chip with nothing under it — the sheet's Event_None, centred under the chips
              like the other sites' event lists (제주 .listEmpty). */}
          {loaded && items.length === 0 && (
            <p className={styles.listEmpty}>
              {lt('Event_None', lang, '지금 진행 중인 이벤트가 없습니다')}
            </p>
          )}
        </div>
      )}
    </LottePageFrame>
  );
}
