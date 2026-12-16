/** 롯데 이벤트 — the 제주 이벤트 list and chips on sample rows. MBTI 추천 waits for a server region. */
import { belowModeBar, LOW_REACH_BANNER_HEIGHT } from './lowReach';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { Fragment, useState } from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { LottePageFrame } from './LottePageFrame';
import { LOTTE_SAMPLE_EVENTS, type SampleEventCategory } from './lotteSample';
import { useLanguageStore } from '@renderer/store/languageStore';
import type { Lang } from '@renderer/lib/i18n';
import { lotteTitle, tcRow } from './lotteCopy';
import { lt } from './lotteText';
import { EventDetailScreen } from '@layouts/components/EventDetailScreen';
import type { EventDetail } from '@shared/types/events';
import styles from './LotteEvents.module.css';

const TITLE = '롯데 이벤트';
/** Filter chips — the sheet's Tab_All / Event_Filter_* rows, Korean as drawn. */
const CATEGORY_TABS: ReadonlyArray<{ label: string; key: string; value: SampleEventCategory }> = [
  { label: '전체', key: 'Tab_All', value: 'ALL' },
  { label: '공연', key: 'Event_Filter_Show', value: 'SHOW' },
  { label: '전시', key: 'Event_Filter_Exhibit', value: 'EXHIBITION' },
  { label: '기타', key: 'Event_Filter_Etc', value: 'ETC' },
];
const chipLabel = (c: (typeof CATEGORY_TABS)[number], lang: Lang): string =>
  lang === 'ko' ? c.label : lt(c.key, lang, c.label);

type SampleEvent = (typeof LOTTE_SAMPLE_EVENTS)[number];

/**
 * A sample row as the shared event detail's record. /api/lotte/events (not wired yet) carries
 * kind · title · dates · time · place and no picture, coordinates or detail call, so the poster
 * stays its grey box and 오시는 길 shows no map.
 */
const sampleDetail = (e: SampleEvent): EventDetail => ({
  eventId: e.id,
  title: e.title,
  location: e.location,
  startDate: null,
  endDate: null,
  eventTime: null,
  eventCategory: e.category,
  orgName: null,
  recruitTarget: null,
  price: null,
  inquiry: null,
  description: null,
  orgLink: null,
  mainImage: '',
  latitude: null,
  longitude: null,
  isFree: null,
});

export function LotteEvents({ controller }: { controller: KioskController }): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage) as Lang;
  const title = lotteTitle(TITLE, lang);
  const [category, setCategory] = useState<SampleEventCategory>('ALL');
  const items = LOTTE_SAMPLE_EVENTS.filter((e) => category === 'ALL' || e.category === category);
  /* B-02 이벤트 상세 (WIT-WITH 9970:57960): the other kiosks' event detail, in place of the list —
     header, tab and chips stay. 뒤로 closes it first. */
  const [opened, setOpened] = useState<SampleEvent | null>(null);
  const goBack = (): void => {
    if (opened) setOpened(null);
    else controller.navigate('home', '뒤로');
  };
  const lowReach = useAccessibilityStore((s) => s.lowReach);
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
                setOpened(null);
              }}
            >
              {chipLabel(c, lang)}
            </button>
          </Fragment>
        ))}
      </div>
      {opened ? (
        // Wrapped like JejuEvents: the detail's root is a full-artboard pointer-events:none layer.
        <div className={`${styles.detailHost} ${lowReach ? styles.detailHostLow : ''}`}>
          <EventDetailScreen detail={sampleDetail(opened)} accent="#DA291C" />
        </div>
      ) : (
        <div className={`${styles.listScroll} ${lowReach ? styles.listScrollLow : ''}`}>
          <div className={styles.list}>
            {items.map((e) => (
              <button key={e.id} type="button" className={styles.card} onClick={() => setOpened(e)}>
                <span className={styles.cardThumb} />
                <span className={styles.cardTitle}>{e.title}</span>
                <span
                  className={styles.cardVenue}
                  aria-label={`${lt('Event_Place', lang, '장소')} ${e.location}`}
                >
                  {e.location}
                </span>
              </button>
            ))}
            {/* A chip with nothing under it — the sheet's Event_None. */}
            {items.length === 0 && (
              <p className={styles.cardTitle}>
                {lt('Event_None', lang, '지금 진행 중인 이벤트가 없습니다')}
              </p>
            )}
          </div>
        </div>
      )}
    </LottePageFrame>
  );
}
