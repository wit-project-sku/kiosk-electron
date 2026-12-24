import { memo, useEffect, useMemo, useRef, useState } from 'react';
import iconAlarm from '@renderer/assets/photos/insadong/ai/icon-alarm.png';
import iconMarker from '@renderer/assets/photos/insadong/ai/icon-marker.png';
import { leadingChosung } from '@renderer/lib/chosung';
import { useLang, type Lang } from '@renderer/lib/i18n';
import { tExact } from '@renderer/lib/loc';
import { shopAddress, shopImages, shopName, shopOpenTime } from '@renderer/lib/shops';
import type { Shop } from '@shared/types/shop';
import { useFitText } from '../fitText';
import { SpotMap, type MapSpot } from '../SpotMap';
import { spotCoords } from '../spotCoords';
import { ScrollButtons } from './ScrollButtons';
import styles from './AttractionGrid.module.css';

const INITIALS = [
  'ㄱ',
  'ㄴ',
  'ㄷ',
  'ㄹ',
  'ㅁ',
  'ㅂ',
  'ㅅ',
  'ㅇ',
  'ㅈ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
] as const;
/** One row of cards — card 730 + the 60 gap under it (7567:60844 − 60801). */
const SCROLL_STEP = 790;

/** Cards drawn up front, and added per step as the visitor nears the end of the grid. */
const PAGE_SIZE = 24;

interface SpotCardProps {
  shop: Shop;
  lang: Lang;
  noImg: string | undefined;
  onOpen: (shop: Shop) => void;
}

/**
 * One 관광명소 card. Memoised because the map reports its viewport on every pan,
 * which re-renders the grid: without this every card (hundreds on 인사동's
 * shop catalogue) rebuilt its name / address / hours / image on each pan. Props
 * are stable across a pan — `shop` is the store's own object and `onOpen` is a
 * fixed callback — so only cards that newly appear render.
 */
const SpotCard = memo(function SpotCard({ shop, lang, noImg, onOpen }: SpotCardProps): JSX.Element {
  /* The API can list a photo whose file is missing from storage. */
  const [broken, setBroken] = useState(false);
  const photo = (!broken && shopImages(shop)[0]) || noImg;
  const address = shopAddress(shop, lang);
  const hours = shopOpenTime(shop.openTime);
  return (
    <button
      type="button"
      className={styles.card}
      data-spot-id={shop.id}
      onClick={() => onOpen(shop)}
    >
      <span className={styles.copy}>
        {photo && (
          <img
            className={styles.photo}
            src={photo}
            alt=""
            draggable={false}
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
          />
        )}
        <span className={styles.copyText}>
          <span className={`${styles.name} ${lang === 'ko' ? '' : styles.nameLong}`}>
            {shopName(shop, lang)}
          </span>
          <span className={styles.metaCol}>
            {address && (
              <span className={styles.meta}>
                <span className={styles.marker} style={{ maskImage: `url("${iconMarker}")` }} />
                <span className={styles.addr}>{address}</span>
              </span>
            )}
            {hours && (
              <span className={`${styles.meta} ${styles.metaHours}`}>
                <span className={styles.alarm} style={{ maskImage: `url("${iconAlarm}")` }} />
                <span className={styles.hours}>{hours}</span>
              </span>
            )}
          </span>
        </span>
      </span>
    </button>
  );
});

interface AttractionGridProps {
  /** The sights, in the order to show them. */
  places: readonly Shop[];
  /** This kiosk's position: where the map opens when no place can be pinned. Pass a stable object. */
  origin: { lat: number; lng: number };
  noImage: string | undefined;
  /** Out of sight but kept as it was, e.g. under an open 상세. */
  hidden?: boolean;
  /** Pass a stable function: the cards are memoised on it. */
  onOpen: (shop: Shop) => void;
}

/**
 * 관광명소 of 인사동, 오색 and 혜화's 여기는 …: the 초성 row, the map and the cards under it, from y920
 * down. The map narrows the cards to what it shows; a tapped pin scrolls to its card.
 */
export function AttractionGrid({
  places,
  origin,
  noImage,
  hidden = false,
  onOpen,
}: AttractionGridProps): JSX.Element {
  const lang = useLang();
  const [initial, setInitial] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  /** Ids the map is showing, or null for "not filtering" (its opening fit). */
  const [mapIds, setMapIds] = useState<number[] | null>(null);
  /** The pin whose callout is open — also the card the list scrolls to. */
  const [pinned, setPinned] = useState<number | null>(null);
  /** How many cards of `listed` are in the DOM. Grows a page at a time; see PAGE_SIZE. */
  const [shown, setShown] = useState(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(
    () => places.filter((s) => !initial || leadingChosung(shopName(s, 'ko')) === initial),
    [places, initial],
  );

  /* Hidden outside Korean rather than translated — an alphabet index only works
     for the alphabet the names are written in, and every card shows its name in
     the visitor's own language. Same call JejuAbout makes. */
  const showInitials = lang === 'ko';

  /* Leaving Korean must also drop an ACTIVE filter, not just the control.
     The row above was already hidden outside Korean, but `visible` kept
     filtering on `initial`, so a visitor who tapped ㅅ and then switched to
     English stayed on the narrowed list with no visible reason and no way to
     clear it. Same effect JejuAbout carries for its own 초성 row. */
  useEffect(() => {
    if (!showInitials && initial !== '') {
      setInitial('');
      setMapIds(null);
      setPinned(null);
    }
  }, [showInitials, initial]);

  /* What the map pins: the 초성-filtered set narrowed to placeable rows.
     Deliberately NOT the viewport-filtered list — feeding the map its own
     output would refit it to whatever it last showed and it would walk itself
     into a corner on every pan. */
  const mapSpots = useMemo<MapSpot[]>(
    () =>
      visible.flatMap((shop) => {
        const at = spotCoords(shop);
        if (!at) return [];
        return [
          {
            id: shop.id,
            lat: at.lat,
            lng: at.lng,
            name: shopName(shop, lang),
            address: shopAddress(shop, lang),
            photo: shopImages(shop)[0],
          },
        ];
      }),
    [visible, lang],
  );

  /* Whether this CATALOGUE can be mapped at all — read off the unfiltered set,
     so "no coordinates anywhere" stays distinct from "this 초성 matched
     nothing". Gating the map on the filtered set would take it away exactly
     when the visitor needs it to escape a dead-end filter. */
  const mappable = useMemo(() => places.some((sh) => spotCoords(sh) !== null), [places]);

  /* The cards the map is showing. Until the map is moved off its opening fit,
     `mapIds` is null and this is `visible` unchanged. */
  const listed = useMemo(() => {
    /* Narrow by the viewport only when there is something pinned to narrow BY —
       an unmapped catalogue would otherwise be filtered down to nothing by a
       map that is showing no pins at all. */
    if (!mapIds || !mappable) return visible;
    const inView = new Set(mapIds);
    return visible.filter((sh) => inView.has(sh.id));
  }, [visible, mapIds, mappable]);

  /* A tapped pin's card must be in the DOM to be scrolled to, so the window always
     reaches at least one page past it. Derived, not state: it is right on the same
     render the pin changes, so the scroll effect below finds the card. */
  const pinnedIndex = pinned === null ? -1 : listed.findIndex((sh) => sh.id === pinned);
  const limit = Math.max(shown, pinnedIndex + PAGE_SIZE);
  const rendered = useMemo(() => listed.slice(0, limit), [listed, limit]);

  /* A new 초성 starts from the first page again. Map pans do NOT reset it —
     that would yank a visitor who has scrolled down back to a short list. */
  useEffect(() => {
    setShown(PAGE_SIZE);
  }, [initial, lang]);

  /* Grow the window when the end of the grid comes within a screen of the view. */
  const more = rendered.length < listed.length;
  useEffect(() => {
    const box = listRef.current;
    const end = sentinelRef.current;
    if (!more || !box || !end) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setShown((n) => Math.max(n, limit) + PAGE_SIZE);
      },
      { root: box, rootMargin: '0px 0px 1500px 0px' },
    );
    io.observe(end);
    return () => io.disconnect();
  }, [more, limit]);

  /* Tapping a pin brings its card to the middle of the grid. */
  useEffect(() => {
    const box = listRef.current;
    if (pinned === null || !box) return;
    const card = box.querySelector<HTMLElement>(`[data-spot-id="${pinned}"]`);
    if (!card) return;
    box.scrollTo({
      top: Math.max(0, card.offsetTop - box.clientHeight / 2 + card.offsetHeight / 2),
      behavior: 'smooth',
    });
  }, [pinned, listed]);

  /* One factor for the card names inside their 521 column. */
  useFitText(
    listRef,
    styles.nameLong,
    lang !== 'ko' && !hidden,
    0.7,
    `${lang}|${visible.length}|${rendered.length}`,
  );

  return (
    <div className={hidden ? styles.hidden : undefined}>
      {showInitials && (
        <div className={styles.initials}>
          {INITIALS.map((letter) => (
            <button
              key={letter}
              type="button"
              className={`${styles.initial} ${letter === initial ? styles.initialOn : ''}`}
              onClick={() => {
                setInitial((cur) => (cur === letter ? '' : letter));
                setMapIds(null);
                setPinned(null);
              }}
            >
              {letter}
            </button>
          ))}
        </div>
      )}

      <div ref={listRef} className={styles.body}>
        <SpotMap
          className={styles.map}
          spots={mapSpots}
          width={1812}
          height={767}
          lang={lang}
          activeId={pinned}
          onSelect={setPinned}
          onOpen={(id) => {
            const hit = places.find((sh) => sh.id === id);
            if (hit) onOpen(hit);
          }}
          onViewportChange={setMapIds}
          /* Where to open when no row can be placed. Without this the map
                   would fall back to JEJU_CENTER — an island 450km away. */
          fallbackCenter={origin}
          fallbackZoom={16}
        />
        {listed.length > 0 ? (
          <>
            <div className={styles.grid}>
              {rendered.map((shop) => (
                <SpotCard key={shop.id} shop={shop} lang={lang} noImg={noImage} onOpen={onOpen} />
              ))}
            </div>
            {more && <div ref={sentinelRef} aria-hidden="true" style={{ height: 1 }} />}
          </>
        ) : (
          <div className={styles.emptyWrap}>
            <p className={styles.empty}>
              {places.length === 0
                ? /* Here_AttractionContent left the sheet (2026-09-30) and t() would print the
                           bare key. Search_NoContent is the sheet's own "no such place" line. */
                  tExact('Here_AttractionContent', lang) ||
                  tExact('Search_NoContent', lang) ||
                  '표시할 관광명소가 없습니다'
                : visible.length > 0
                  ? /* The MAP is narrowed, not the filter — 전체 보기 is the way back. */
                    tExact('Here_NoMatchInView', lang) || '이 지역에는 관광명소가 없습니다'
                  : tExact('Here_NoMatch', lang) || '해당 초성의 관광명소가 없습니다'}
            </p>
            {visible.length > 0 && mapIds && (
              <button type="button" className={styles.resetView} onClick={() => setMapIds(null)}>
                {tExact('Here_ShowAll', lang) || '전체 보기'}
              </button>
            )}
          </div>
        )}
      </div>

      <ScrollButtons target={listRef} step={SCROLL_STEP} />
    </div>
  );
}
