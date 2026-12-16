import { Fragment, useState } from 'react';
import qrCodeImg from '@renderer/assets/event-qr.png';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { EventRegion } from '@shared/types/events';
import { iconUrl } from '@renderer/assets/icons/insadong';
import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import { EventDetailScreen } from '@layouts/components/EventDetailScreen';
import { useLang } from '@renderer/lib/i18n';
import { t, tExact } from '@renderer/lib/loc';
import { ui, uiParts } from '@renderer/lib/uiText';
import { InsadongHeader } from './InsadongHeader';
import { InsadongLeftNav } from './InsadongLeftNav';
import styles from './InsadongEvents.module.css';
import { CATEGORY_TABS, EVENT_ROW_PITCH } from '@layouts/components/events/eventTabs';
import { QrZoom } from '@layouts/components/events/QrZoom';
import { useEventsScreen } from '@layouts/components/events/useEventsScreen';
import {
  MBTI_GRID,
  MBTI_LABEL_KEYS,
  useMbtiPicker,
} from '@layouts/components/events/useMbtiPicker';

/** One generous page — the list scrolls (Figma draws a scrollbar and ▲/▼,
 *  not page numbers). Six cards (3×2) are visible at rest. */
/** Result slots the modal draws (Figma 7525:77364 has exactly two columns). */
const RESULT_SLOTS = 2;

// Figma row-major order (5494:151799): E S T J / I N F P.
interface MbtiSectionProps {
  /** API region for the recommendation call (fixed per kiosk). */
  region: EventRegion;
}

/**
 * MBTI 선택 워크플로우 (Figma 7525:77206 / 77253 / 77309): a 4×2 toggle grid
 * (one pick per E/I·S/N·T/F·J/P axis) → "추천 결과 보기" → "결과 로딩중.." →
 * a results card (two events + a close button). Results come from
 * GET /api/events/recommend (region + MBTI).
 */
function MbtiSection({ region }: MbtiSectionProps): JSX.Element {
  const lang = useLang();
  const { selected, status, results, toggle, submit, close } = useMbtiPicker(region);

  return (
    <>
      <div className={styles.mbtiGrid}>
        {MBTI_GRID.map((letter) => (
          <button
            key={letter}
            type="button"
            className={`${styles.mbtiCell} ${selected.has(letter) ? styles.mbtiCellSelected : ''}`}
            onClick={() => toggle(letter)}
          >
            <span className={styles.mbtiLetter}>{letter}</span>
            <span className={styles.mbtiLabel}>{ui(MBTI_LABEL_KEYS[letter], lang)}</span>
          </button>
        ))}
      </div>

      {status === 'loading' ? (
        <div className={`${styles.mbtiCta} ${styles.mbtiCtaLoading}`}>
          <span className={styles.mbtiSpinner} />
          {ui('mbtiLoading', lang)}
        </div>
      ) : (
        <button type="button" className={styles.mbtiCta} onClick={() => void submit()}>
          {tExact('Event_MBTI_results', lang) || ui('mbtiSubmit', lang)}
        </button>
      )}

      <p className={styles.mbtiDesc}>
        {/* "{region}" is substituted here so the accent span survives translation. */}
        {uiParts('mbtiIntro', lang)[0]}
        <span className={styles.mbtiAccent}>
          {`${t('Event_Tab_Insadong', lang)} ${t('MainButton_Event', lang)}`}
        </span>
        {uiParts('mbtiIntro', lang)[1]}
        <br />
        <br />
        {(
          tExact('Event_MBTI_guide2', lang).replace(/<br\s*\/?>\s*/gi, '\n') || ui('mbtiHint', lang)
        )
          .split('\n')
          .map((line, i, all) => (
            <span key={i}>
              {line}
              {i < all.length - 1 && <br />}
            </span>
          ))}
      </p>

      {status === 'results' && (
        <div className={styles.modalOverlay} onClick={close}>
          <div className={styles.resultsBox} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles.modalClose}
              onClick={close}
              aria-label={ui('close', lang)}
            >
              <svg className={styles.modalCloseIcon} viewBox="0 0 125 125" aria-hidden="true">
                <circle
                  cx="62.5"
                  cy="62.5"
                  r="58"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4.3"
                />
                <path
                  d="M44 44 L81 81 M81 44 L44 81"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="4.3"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            {results.length > 0 ? (
              <div className={styles.resultsCards}>
                {results.slice(0, RESULT_SLOTS).map((event) => (
                  <div key={event.eventId} className={styles.resultCard}>
                    <div className={styles.resultThumb}>
                      {event.mainImage && <img src={event.mainImage} alt="" draggable={false} />}
                    </div>
                    <p className={styles.resultTitle}>{event.title}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className={styles.noDataText}>{ui('noRecommendations', lang)}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

interface InsadongEventsProps {
  controller: KioskController;
}

/**
 * Native replacement for the withevent.kr <webview> embed — same header/leftNav/
 * banner chrome as every other content screen, laid out at Figma px on the
 * 2160×3840 artboard (7525:77206 MBTI, 77253 loading, 77309 results,
 * 77412 list, 77551 detail). Two tabs (인사동 / MBTI), a scrolling event grid,
 * and a QR footer; the MBTI tab swaps the body for MbtiSection.
 */
export function InsadongEvents({ controller }: InsadongEventsProps): JSX.Element {
  const goHome = (): void => controller.navigate('home', 'Back');
  const banner = useRotatingBanner();
  const lang = useLang();
  /** Tab label from the sheet; MBTI (no key) keeps its literal id. */

  const [qrZoomOpen, setQrZoomOpen] = useState(false);
  const page = useEventsScreen('INSA', 'Event_Tab_Insadong', goHome);

  return (
    <>
      {iconUrl('bg') && <img className={styles.bg} src={iconUrl('bg')} alt="" draggable={false} />}

      <InsadongHeader title="인사동 이벤트" onHome={goHome} onBack={page.goBack} />

      <div className={styles.regionTabs}>
        {page.tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`${styles.regionTab} ${tab.selected ? styles.regionTabSelected : ''}`}
            onClick={tab.select}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {page.isMbti ? (
        <MbtiSection region="INSA" />
      ) : (
        <>
          <div className={styles.categoryTabs}>
            {CATEGORY_TABS.map((c, i) => (
              <Fragment key={c.value}>
                {i > 0 && <span className={styles.categorySep}>ㅣ</span>}
                <button
                  type="button"
                  className={`${styles.categoryTab} ${c.value === page.category ? styles.categoryTabSelected : ''}`}
                  onClick={() => page.selectCategory(c.value)}
                >
                  {t(c.key, lang)}
                </button>
              </Fragment>
            ))}
          </div>

          {page.detailId !== null ? (
            <EventDetailScreen eventId={page.detailId} accent="var(--kiosk-primary)" />
          ) : (
            <>
              <div ref={page.listRef} className={styles.listScroll}>
                <div className={styles.grid}>
                  {page.items.map((event) => (
                    <button
                      key={event.eventId}
                      type="button"
                      className={styles.card}
                      onClick={() => page.openDetail(event.eventId)}
                    >
                      <div className={styles.thumb}>
                        {event.mainImage && <img src={event.mainImage} alt="" draggable={false} />}
                      </div>
                      <p className={styles.cardTitle}>{event.title}</p>
                      <p className={styles.cardVenue}>{event.location}</p>
                    </button>
                  ))}
                </div>

                {!page.loading && page.items.length === 0 && (
                  <p className={styles.emptyState}>
                    {page.error ? ui('eventsLoadFailed', lang) : ui('eventsEmpty', lang)}
                  </p>
                )}
              </div>

              {page.items.length > 0 && (
                <>
                  <button
                    type="button"
                    className={`${styles.scrollBtn} ${styles.scrollUp}`}
                    onClick={() => page.scrollBy(-EVENT_ROW_PITCH)}
                    aria-label="위로"
                  >
                    {iconUrl('scroll-arrow') && (
                      <img
                        src={iconUrl('scroll-arrow')}
                        alt=""
                        className={styles.scrollBtnImg}
                        draggable={false}
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    className={`${styles.scrollBtn} ${styles.scrollDown}`}
                    onClick={() => page.scrollBy(EVENT_ROW_PITCH)}
                    aria-label="아래로"
                  >
                    {iconUrl('scroll-arrow') && (
                      <img
                        src={iconUrl('scroll-arrow')}
                        alt=""
                        className={styles.scrollBtnImg}
                        draggable={false}
                      />
                    )}
                  </button>
                </>
              )}
            </>
          )}

          <div className={styles.qrFooter}>
            <div className={styles.qrDivider} />
            <p className={styles.qrSource}>
              {tExact('Event_Source', lang) || ui('eventSource', lang)}
            </p>
            <button
              type="button"
              className={styles.qrFrame}
              onClick={() => setQrZoomOpen(true)}
              aria-label="QR"
            >
              <img src={qrCodeImg} alt="" draggable={false} />
            </button>
          </div>
        </>
      )}

      <InsadongLeftNav onHome={goHome} onBack={page.goBack} />

      {banner && (
        <button
          type="button"
          className={styles.banner}
          onClick={() => controller.startPhoto()}
          aria-label="가상 한복 체험"
        >
          <img src={banner} alt="" draggable={false} />
        </button>
      )}

      {qrZoomOpen && <QrZoom styles={styles} onClose={() => setQrZoomOpen(false)} />}
    </>
  );
}
