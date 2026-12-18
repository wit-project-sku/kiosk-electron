import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import qrCodeImg from '@renderer/assets/event-qr.png';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { EventRecommendation, EventRegion } from '@shared/types/events';
import { useLang, type Lang } from '@renderer/lib/i18n';
import { sheetText, t } from '@renderer/lib/loc';
import { ui, uiParts } from '@renderer/lib/uiText';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { EventDetailScreen } from '../EventDetailScreen';
import { useFitText } from '../fitText';
import { CATEGORY_TABS, EVENT_ROW_PITCH } from './eventTabs';
import {
  mbtiGuideText,
  mbtiHintText,
  mbtiLabel,
  mbtiSubmitText,
  renderSheetLines,
} from './eventSheetText';
import { QrZoom } from './QrZoom';
import { useEventsScreen } from './useEventsScreen';
import { MBTI_GRID, MBTI_LABEL_KEYS, useMbtiPicker } from './useMbtiPicker';

export interface MbtiResultsProps {
  results: readonly EventRecommendation[];
  onClose: () => void;
  onOpenQr: () => void;
}

/**
 * What differs between the sites that draw this page. `styles` decides two things by what it has:
 * without `.track` the list keeps its own scrollbar, and without `.lowEvents` ♿ is the shell's.
 */
export interface EventsSite {
  region: EventRegion;
  /** Sheet row of the site tab's label. */
  tabKey: string;
  styles: Readonly<Record<string, string>>;
  background: ReactNode;
  header: (subtitle: string | undefined, onBack: () => void) => ReactNode;
  rail: (onHome: () => void, onBack: () => void) => ReactNode;
  /** The 상점 검색 promo's art. */
  banner?: string | undefined;
  /** Drawn instead of the 상점 검색 promo. */
  promo?: ReactNode;
  arrow: string | undefined;
  /** Sheet rows for the 상세's description, first filled one wins. */
  detailSubtitleKeys: readonly string[];
  /** A tap on the list's QR enlarges it. */
  zoomsQr?: boolean;
  /** Shrink the category row to one line in the longer languages. */
  fitCategoryRow?: boolean;
  /** The words the quiz's intro sets in the site colour, as the sheet's sentence has them. */
  mbtiAccents: (lang: Lang) => readonly [string, ...string[]];
  mbtiSpinner: ReactNode;
  /** The recommendations over the page: the sites' frames draw them differently. */
  MbtiResults: (props: MbtiResultsProps) => JSX.Element;
}

/** Figma draws the category row as one text run; these are its literal separators. */
const CATEGORY_GAPS = ['       ㅣ          ', '        ㅣ          ', '        ㅣ          '];
const CATEGORY_GAP_LONG = '   ㅣ   ';

function categoryGap(index: number, long: boolean): string | null {
  if (index >= CATEGORY_TABS.length - 1) return null;
  return long ? CATEGORY_GAP_LONG : (CATEGORY_GAPS[index] ?? null);
}

function MbtiSection({ site, onOpenQr }: { site: EventsSite; onOpenQr: () => void }): JSX.Element {
  const { styles, MbtiResults } = site;
  const lang = useLang();
  const picker = useMbtiPicker(site.region);
  const accents = site.mbtiAccents(lang);
  const guide = mbtiGuideText(lang);
  const [before, after] = uiParts('mbtiIntro', lang);

  return (
    <>
      <div className={styles.mbtiGrid}>
        {MBTI_GRID.map((letter) => (
          <button
            key={letter}
            type="button"
            className={`${styles.mbtiCell} ${picker.selected.has(letter) ? styles.mbtiCellSelected : ''}`}
            onClick={() => picker.toggle(letter)}
          >
            <span className={styles.mbtiLetter}>{letter}</span>
            <span className={styles.mbtiLabel}>
              {mbtiLabel(letter, lang, MBTI_LABEL_KEYS[letter])}
            </span>
          </button>
        ))}
      </div>

      {picker.status === 'loading' ? (
        <div className={`${styles.mbtiCta} ${styles.mbtiCtaLoading}`}>
          {site.mbtiSpinner}
          {ui('mbtiLoading', lang)}
        </div>
      ) : (
        <button type="button" className={styles.mbtiCta} onClick={() => void picker.submit()}>
          {mbtiSubmitText(lang)}
        </button>
      )}

      <p className={styles.mbtiDesc}>
        {guide ? (
          renderSheetLines(guide, [...accents], styles.mbtiAccent)
        ) : (
          <>
            {before}
            <span className={styles.mbtiAccent}>{accents.at(-1)}</span>
            {after}
          </>
        )}
        <br />
        <br />
        {renderSheetLines(mbtiHintText(lang))}
      </p>

      {picker.status === 'results' && (
        <MbtiResults results={picker.results} onClose={picker.close} onOpenQr={onOpenQr} />
      )}
    </>
  );
}

/** 이벤트 of 인사동, 오색시장 and 화성휴게소: the site's events by category, the 상세 in their place, and MBTI. */
export function EventsPage({
  controller,
  site,
}: {
  controller: KioskController;
  site: EventsSite;
}): JSX.Element {
  const { styles } = site;
  const goHome = (): void => controller.navigate('home', 'Back');
  const lang = useLang();
  const low = useAccessibilityStore((s) => s.lowReach) && styles.lowEvents !== undefined;
  const page = useEventsScreen(site.region, site.tabKey, goHome);
  const [qrZoomOpen, setQrZoomOpen] = useState(false);
  const longRow = lang !== 'ko' && site.fitCategoryRow === true;
  const categoryRef = useRef<HTMLParagraphElement>(null);
  useFitText(
    categoryRef,
    styles.categoryRow,
    longRow,
    0.6,
    lang + String(page.isMbti) + String(low),
    'ink',
  );
  const detailSubtitle =
    page.detailId === null
      ? undefined
      : site.detailSubtitleKeys.map((key) => sheetText(key, lang)).find(Boolean);
  const header = site.header(detailSubtitle, page.goBack);

  const [thumb, setThumb] = useState<{ top: number; size: number } | null>(null);
  const showList = !page.isMbti && page.detailId === null;
  useEffect(() => {
    const el = page.listRef.current;
    if (!el) {
      setThumb(null);
      return undefined;
    }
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
  }, [showList, page.items, page.listRef]);

  return (
    <div className={low ? `${styles.root} ${styles.lowEvents}` : styles.root}>
      {site.background}

      {low ? <div className={styles.lowHeader}>{header}</div> : header}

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
        <MbtiSection site={site} onOpenQr={() => setQrZoomOpen(true)} />
      ) : (
        <>
          <p
            ref={categoryRef}
            className={
              longRow ? `${styles.categoryRow} ${styles.categoryRowLong}` : styles.categoryRow
            }
          >
            {CATEGORY_TABS.map((c, i) => (
              <Fragment key={c.value}>
                <button
                  type="button"
                  className={`${styles.categoryTab} ${c.value === page.category ? styles.categoryTabSelected : ''}`}
                  data-label={t(c.key, lang)}
                  onClick={() => page.selectCategory(c.value)}
                >
                  <span>{t(c.key, lang)}</span>
                </button>
                {categoryGap(i, longRow)}
              </Fragment>
            ))}
          </p>

          {page.detailId !== null ? (
            <div className={styles.detailSlot}>
              <EventDetailScreen eventId={page.detailId} accent="var(--kiosk-primary)" />
            </div>
          ) : (
            <>
              <div ref={page.listRef} className={styles.list}>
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
              </div>

              {!page.loading && page.items.length === 0 && (
                <p className={styles.emptyState}>
                  {page.error ? ui('eventsLoadFailed', lang) : ui('eventsEmpty', lang)}
                </p>
              )}

              {thumb && (
                <>
                  {styles.track && (
                    <div className={styles.track} aria-hidden>
                      <span
                        className={styles.trackThumb}
                        style={{ top: `${thumb.top * 100}%`, height: `${thumb.size * 100}%` }}
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    className={`${styles.scrollBtn} ${styles.scrollUp}`}
                    onClick={() => page.scrollBy(-EVENT_ROW_PITCH)}
                    aria-label="위로"
                  >
                    {site.arrow && (
                      <img
                        src={site.arrow}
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
                    {site.arrow && (
                      <img
                        src={site.arrow}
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

          {/* 7918:122003 — rule, the framed QR and the data source. */}
          <div className={styles.qrFooter}>
            <div className={styles.qrDivider} />
            {site.zoomsQr ? (
              <button
                type="button"
                className={styles.qrFrame}
                onClick={() => setQrZoomOpen(true)}
                aria-label="QR"
              >
                <img src={qrCodeImg} alt="" draggable={false} />
              </button>
            ) : (
              <>
                <div className={styles.qrFrame} />
                <div className={styles.qrImg}>
                  <img src={qrCodeImg} alt="QR" draggable={false} />
                </div>
              </>
            )}
            <p className={styles.qrSource}>
              {sheetText('Event_Source', lang, { [lang]: ui('eventSource', lang) })}
            </p>
          </div>
        </>
      )}

      {site.rail(goHome, page.goBack)}

      {site.promo}

      {/* 7918:121878 — the 상점 검색 promo under a main 1 strip: it opens 검색. */}
      {site.banner && (
        <button
          type="button"
          className={styles.searchBanner}
          onClick={() => controller.navigate('search', '검색')}
          aria-label={ui('searchShops', lang)}
        >
          <img src={site.banner} alt="" draggable={false} />
          <span className={styles.searchBannerStrip} />
        </button>
      )}

      {qrZoomOpen && <QrZoom styles={styles} onClose={() => setQrZoomOpen(false)} />}
    </div>
  );
}
