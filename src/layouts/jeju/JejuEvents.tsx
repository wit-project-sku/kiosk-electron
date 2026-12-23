/**
 * 제주도 이벤트 — Figma nodes 6212:54808 (MBTI tab at rest), 6212:54858 (mid
 * request), 6308:78956 (results) and 6212:54917 (list tab), the 2026-08-24
 * redesign of 6052:45789 / 6052:46385. The event detail behind a card is
 * 6212:55057 — the shared EventDetailScreen, unchanged by this pass.
 *
 * Two tabs share the header and the banner:
 *  - the region tab lists real events from the witteria API (category chips →
 *    a 3-across scrolling card grid → the shared event detail page), and
 *  - the MBTI tab picks up to one letter per axis, then 추천 결과 보기 calls the
 *    recommendation endpoint.
 *
 * The behaviour is the other sites' (useEventsScreen, useMbtiPicker); only the
 * presentation is Jeju's.
 */
import { Fragment } from 'react';
import type { EventCategory, EventRegion } from '@shared/types/events';
import type { KioskController } from '@renderer/hooks/useKioskController';
import { jejuIconUrl } from '@renderer/assets/icons/jeju';
import { EventDetailScreen } from '@layouts/components/EventDetailScreen';
import { pick, useLang } from '@renderer/lib/i18n';
import { sheetText, t } from '@renderer/lib/loc';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { JejuPageFrame } from './JejuPageFrame';
import list from '@layouts/components/events/eventList.module.css';
import styles from './JejuEvents.module.css';
import { belowModeBar, LOW_REACH_BANNER_HEIGHT } from './lowReach';
import { useVoiceIntro } from '@layouts/components/voice/intro';
import { mbtiLabel, renderSheetLines } from '@layouts/components/events/eventSheetText';
import { CATEGORY_TABS } from '@layouts/components/events/eventTabs';
import { useEventsScreen } from '@layouts/components/events/useEventsScreen';
import {
  MBTI_GRID,
  MBTI_LABEL_KEYS,
  useMbtiPicker,
} from '@layouts/components/events/useMbtiPicker';

interface Props {
  controller: KioskController;
}

/** API region of the list and the recommendations. */
const REGION: EventRegion = 'JEJU';

/**
 * The close button's accessible name. Authored here rather than pulled from
 * Localization_Jeju because the sheet carries no close/닫기 row — the button is
 * new with 6760:37439 — and an unanswered `t()` would render the raw key.
 */
const CLOSE_LABEL = {
  ko: '닫기',
  en: 'Close',
  ja: '閉じる',
  zh: '关闭',
  vi: 'Đóng',
  th: 'ปิด',
  ru: 'Закрыть',
  id: 'Tutup',
};

const VOICE_LIST = ['jeju.event.list'] as const;
const VOICE_DETAIL = ['jeju.event.detail'] as const;
const VOICE_MBTI = ['jeju.event.mbti'] as const;

/*
 * ★ NO QR on this page (removed 2026-08-24 at the user's request). It used to
 * draw the shared `event-qr.png` — the bottom-right "QR 클릭! ← 모바일에서
 * 확인하기" row and the full-screen zoom it opened — over every state of both
 * tabs. Both are gone, along with the `qrZoom` state and the ~15 `.qr*` rules
 * that only they used.
 *
 * The ASSET stays: Insadong, 오산 and 화성 all import the same file and still
 * draw their own QR rows. This removal is 제주-only.
 */

/** Result slots the modal draws (Figma 6173:100721 has exactly two columns). */
const RESULT_SLOTS = 2;

export function JejuEvents({ controller }: Props): JSX.Element {
  const lang = useLang();
  const closeIcon = jejuIconUrl('ico-close');
  const page = useEventsScreen(REGION, 'Event_Tab_Jeju', () =>
    controller.navigate('home', '뒤로'),
  );
  const { isMbti, category, items, loading, error, detailId } = page;
  const { selected, status, results, toggle, submit, close } = useMbtiPicker(REGION);
  useVoiceIntro(isMbti ? VOICE_MBTI : detailId != null ? VOICE_DETAIL : VOICE_LIST);
  /* ♿ re-lays this page out rather than shifting it — the tab row moves to the
     foot of the artboard and the MBTI content follows it down — so almost every
     positioned element takes a second class. See the low-reach block at the end
     of JejuEvents.module.css for the y map. */
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  /* Params are optional because CSS Module lookups are typed `string | undefined`. */
  const low = (base?: string, alt?: string): string => `${base ?? ''} ${lowReach ? alt ?? '' : ''}`;

  const selectCategory = (value: EventCategory): void => {
    page.selectCategory(value);
    /* VideoSubtitle_귀이, 재생조건 "이벤트 -> 카테고리 선택": Event_Category.
       ALL is the unfiltered list rather than a category, so it hands the display
       back to the screen's own Event clip — otherwise entering the page (which
       starts on ALL) and pressing ALL would report two different things. */
    void window.api.kiosk.setScreen(value === 'ALL' ? 'events' : 'events_category');
  };

  return (
    <JejuPageFrame
      controller={controller}
      title="제주도 이벤트"
      bannerFallback="banner-detail"
      onBack={page.goBack}
      /* ♿ 6532:39157: the mode-bar shape with the promo KEPT under the bar, so
         the header lands at bar + 573 (the frame's 686). The body shift stays 0 — this page
         positions its own low-reach body (see the CSS). */
      lowReachModeBar
      lowReachBarBanner
      lowReachShift={belowModeBar(LOW_REACH_BANNER_HEIGHT)}
    >
      <div className={low(list.tabs, list.tabsLow)}>
        {page.tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            className={`${list.tab} ${tb.selected ? list.tabActive : ''}`}
            onClick={tb.select}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {!isMbti ? (
        <>
          {/* One centred line, "전체 ㅣ 공연 ㅣ 전시 ㅣ 기타" — the ㅣ separators
              are real glyphs in the design, drawn between the labels rather
              than as a border, so they are rendered as inert spans. */}
          <div className={low(list.chips, list.chipsLow)}>
            {CATEGORY_TABS.map((c, i) => (
              <Fragment key={c.value}>
                {i > 0 && <span className={list.chipSep}>ㅣ</span>}
                <button
                  type="button"
                  className={`${list.chip} ${c.value === category ? list.chipActive : ''}`}
                  onClick={() => selectCategory(c.value)}
                >
                  {t(c.key, lang)}
                </button>
              </Fragment>
            ))}
          </div>

          {detailId !== null ? (
            // The 제주 event detail has no frame of its own in Figma; the shared
            // page is identical on every kiosk and takes the brand colour, so
            // this is the same detail Hwaseong opens, in 제주 orange.
            //
            // It must be wrapped: its root is a full-artboard pointer-events:none
            // layer (only the map re-enables), but JejuPageFrame's `.body > *`
            // rule would force it back to `auto` at equal specificity and let it
            // swallow every tap on the header underneath.
            <div className={low(list.detailHost, styles.detailHostLow)}>
              <EventDetailScreen eventId={detailId} accent="#ff7f0f" />
            </div>
          ) : (
            <>
              <div ref={page.listRef} className={low(`${list.listScroll} ${styles.listScroll}`, styles.listScrollLow)}>
                <div className={list.list} data-voice-list>
                  {items.map((event) => (
                    <button
                      key={event.eventId}
                      type="button"
                      className={list.card}
                      onClick={() => page.openDetail(event.eventId)}
                    >
                      {/* The plate is always drawn: it is the design's empty-image
                          state and also what shows while a photo loads. */}
                      <span className={list.cardThumb}>
                        {event.mainImage && (
                          <img src={event.mainImage} alt="" draggable={false} loading="lazy" />
                        )}
                      </span>
                      <span className={list.cardTitle}>{event.title}</span>
                      <span className={list.cardVenue}>{event.location}</span>
                    </button>
                  ))}
                </div>

                {!loading && items.length === 0 && (
                  <p className={`${list.listEmpty} ${styles.listEmpty}`} data-voice-state={error ? 'error' : 'empty'}>
                    {error ? '이벤트를 불러오지 못했습니다.' : '등록된 이벤트가 없습니다.'}
                  </p>
                )}
              </div>

              {/* Localization_Jeju `Event_Source` — attribution under the grid.
                  Hidden when the list fetch failed. */}
              {!error && (
                <p className={low(styles.listSource, styles.listSourceLow)}>
                  {sheetText('Event_Source', lang)}
                </p>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <div className={low(styles.grid, styles.gridLow)}>
            {MBTI_GRID.map((letter) => (
              <button
                key={letter}
                type="button"
                className={`${styles.cell} ${selected.has(letter) ? styles.cellSelected : ''}`}
                onClick={() => toggle(letter)}
              >
                <span className={styles.letter}>{letter}</span>
                <span className={styles.axisLabel}>{mbtiLabel(letter, lang, MBTI_LABEL_KEYS[letter])}</span>
              </button>
            ))}
          </div>

          {status === 'loading' ? (
            <div className={`${low(styles.cta, styles.ctaLow)} ${styles.ctaLoading}`} data-voice-state="loading">
              <span className={styles.spinner} />
              결과 로딩중..
            </div>
          ) : (
            <button
              type="button"
              className={low(styles.cta, styles.ctaLow)}
              onClick={() => void submit()}
            >
              {sheetText('Event_MBTI_results', lang, { ko: '추천 결과 보기' })}
            </button>
          )}

          {/* Both paragraphs come from Localization_Jeju (Event_MBTI_guide1 /
              _guide2), which stores its own break as a literal `<br/>`.
              The orange accent the frame puts on "제주도 이벤트" is NOT
              reconstructed: the phrase moves inside the sentence in every other
              language, so locating it would be a guess. Korean-only copy in all
              eight languages was the worse trade. */}
          <p className={low(styles.desc, styles.descLow)}>
            {[
              sheetText('Event_MBTI_guide1', lang, {
                ko: 'MBTI 성향과 취향을 반영해<br/>제주도 이벤트를 맞춤 추천해드립니다!',
              }),
              sheetText('Event_MBTI_guide2', lang, {
                ko: 'MBTI 4가지 유형을 전부 선택하지 않아도<br/>나만의 추천 결과를 받아볼 수 있어요!',
              }),
            ].map((para, p) => (
              <span key={p}>
                {p > 0 && (
                  <>
                    <br />
                    <br />
                  </>
                )}
                {renderSheetLines(para)}
              </span>
            ))}
          </p>

          {status === 'results' && (
            // Figma node 6308:78956 — two columns over a close button
            // (6760:37439). Tapping the dim still dismisses and is unchanged;
            // the button makes that exit VISIBLE, which is what the redesign is
            // for — a visitor at a kiosk has no reason to guess that the dark
            // area around a card is tappable.
            <div
              className={low(styles.overlay, styles.overlayLow)}
              role="presentation"
              onClick={close}
            >
              <div
                className={`${styles.modal} ${lowReach ? styles.modalLow : ''}`}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Outside the results/empty branch on purpose: a card saying
                    "추천 결과가 없습니다" is the one a visitor most wants out of. */}
                <button
                  type="button"
                  className={styles.modalClose}
                  onClick={close}
                  aria-label={pick(CLOSE_LABEL, lang)}
                  data-pad-dismiss
                >
                  {closeIcon && (
                    <img
                      src={closeIcon}
                      alt=""
                      className={styles.modalCloseIcon}
                      draggable={false}
                    />
                  )}
                </button>

                {results.length > 0 ? (
                  <>
                    {/* The design lays out exactly two slots; extra results the
                        API returns are not shown. */}
                    {results.slice(0, RESULT_SLOTS).map((r, i) => (
                      <div
                        key={r.eventId}
                        className={`${styles.result} ${i === 0 ? styles.resultLeft : styles.resultRight}`}
                      >
                        {r.mainImage ? (
                          <img src={r.mainImage} alt="" className={styles.resultImg} draggable={false} />
                        ) : (
                          <span className={styles.resultImg} />
                        )}
                        <p className={styles.resultName}>{r.title}</p>
                        {/* Figma also shows a venue line ("서울역사박물관 1층
                            로비전시실"), but EventRecommendation carries only
                            eventId/title/mainImage — no location — so there is
                            nothing to render. It needs an API field. */}
                      </div>
                    ))}
                    {/* No QR here: 6308:78956 draws the card with the two event
                        columns and the close button, and nothing else. */}
                  </>
                ) : (
                  // "없습니다", not "불러오지 못했습니다": `results` is empty both
                  // when the call fails AND when the API legitimately matches
                  // nothing, and the second is the common case. Same wording the
                  // other three locations use.
                  <p className={styles.modalEmpty}>추천 결과가 없습니다.</p>
                )}
              </div>
            </div>
          )}
        </>
      )}

    </JejuPageFrame>
  );
}
