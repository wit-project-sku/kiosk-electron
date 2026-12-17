import { useEffect, useMemo, useRef, useState } from 'react';
import { leadingChosung } from '@renderer/lib/chosung';
import { useLang } from '@renderer/lib/i18n';
import {
  padImages,
  shopAddress,
  shopDescription,
  shopImages,
  shopName,
  shopSecondCategory,
  shopsForBase,
} from '@renderer/lib/shops';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useShopStore } from '@renderer/store/shopStore';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { Shop } from '@shared/types/shop';
import { useFitText } from '../fitText';
import styles from './ShopList.module.css';

interface ShopListProps {
  /** The screen showing the list — names the customer display's clip. */
  screen: KioskScreenId;
  /** witteria `baseCategoryKr` of the rows to list. */
  baseCategory: string;
  /** Draw the 초성 row (Korean only in any case). */
  initials?: boolean;
  /** Stands in for a missing photo. */
  noImage: string | undefined;
  onOpen: (shop: Shop) => void;
}

/** Korean initial-consonant index (Figma 7525:77716). Doubled initials fold
 *  onto the single letter the row actually draws (ㄲ→ㄱ, ㄸ→ㄷ, …). */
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
const SCROLL_STEP = 450;

/** The disc with a chevron (Figma Group 310), in the site's main colour. */
function ScrollArrow(): JSX.Element {
  return (
    <svg viewBox="0 0 85 85" className={styles.scrollBtnImg} aria-hidden="true">
      <circle cx="42.5" cy="42.5" r="42.5" fill="var(--kiosk-primary)" />
      <path
        d="M48.875 24.4375L30.8125 42.5L48.875 60.5625"
        fill="none"
        stroke="#fff"
        strokeWidth="6.43496"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Body of 인사동 and 혜화's 뭐먹지 / 뭐사지 (and 인사동's 숙박): category tabs, the 초성 row and the
 * scrolling cards, from y700 down. The page around it — header, background, rail — is the site's.
 * Rows come from the witteria shops API (cached), by base category and the chosen second category.
 */
export function ShopList({
  screen,
  baseCategory,
  initials = true,
  noImage,
  onOpen,
}: ShopListProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const shops = useShopStore((s) => s.shops);
  const [selected, setSelected] = useState('');
  const [initial, setInitial] = useState('');

  /* 초성 index is Korean-only: an alphabet index only works for the alphabet
     the names are written in, and every card shows its name in the visitor's
     own language. */
  const showInitials = initials && lang === 'ko';

  /* Leaving Korean must also drop an ACTIVE filter, not just the control.
     Otherwise a visitor who taps ㅅ and then switches to English is left on a
     narrowed list with no visible reason and no way to clear it. */
  useEffect(() => {
    if (!showInitials && initial !== '') setInitial('');
  }, [showInitials, initial]);

  const listRef = useRef<HTMLDivElement>(null);

  const baseShops = useMemo(() => shopsForBase(shops, baseCategory), [shops, baseCategory]);

  // Tabs derived from the shops' second categories (localized labels).
  const tabs = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of baseShops) {
      const kr = s.secondCategoryKr;
      if (kr && !map.has(kr)) map.set(kr, shopSecondCategory(s, lang));
    }
    return [...map.entries()]
      .map(([kr, label]) => ({ kr, label }))
      .sort((a, b) => (parseInt(a.kr, 10) || 999) - (parseInt(b.kr, 10) || 999));
  }, [baseShops, lang]);

  const activeKr = selected || tabs[0]?.kr || '';

  useEffect(() => {
    if (activeKr) void window.api.kiosk.setScreen(`${screen}_category`);
  }, [activeKr, screen]);

  const visible = useMemo(() => {
    const filtered = baseShops.filter((s) => {
      if (s.secondCategoryKr !== activeKr) return false;
      if (initial && leadingChosung(s.shopNameKr ?? '') !== initial) return false;
      return true;
    });
    // Show in random order, but float shops that HAVE photos to the top.
    // Fisher–Yates shuffle, then a stable sort by "has images" keeps the
    // random order within both the with-images and no-image groups.
    const shuffled = [...filtered];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }
    return shuffled.sort(
      (a, b) => (shopImages(b).length > 0 ? 1 : 0) - (shopImages(a).length > 0 ? 1 : 0),
    );
  }, [baseShops, activeKr, initial]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [activeKr, initial]);

  const fewTabs = tabs.length <= 5;

  /* Korean category names are 2–3 glyphs and fit the 340px tab on one line; the
     other languages run to "Товары для художников". In those, the tab label
     wraps and the row shrinks together if it still overflows — see the
     "Other languages" block in the CSS. */
  const wide = lang !== 'ko';
  const tabsRef = useRef<HTMLDivElement>(null);
  useFitText(tabsRef, styles.tab, wide, 0.72, tabs.map((x) => x.label).join('|'));

  return (
    <>
      <div className={lowReach ? `${styles.results} ${styles.resultsLow}` : styles.results}>
        <div ref={tabsRef} className={fewTabs ? `${styles.tabs} ${styles.tabsRow}` : styles.tabs}>
          {tabs.map((tab) => (
            <button
              key={tab.kr}
              type="button"
              className={`${styles.tab} ${wide ? styles.tabLong : ''} ${fewTabs ? styles.tabWide : ''} ${tab.kr === activeKr ? styles.tabSelected : ''}`}
              onClick={() => {
                setSelected(tab.kr);
                setInitial('');
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {showInitials && (
          <div className={styles.initials}>
            {INITIALS.map((letter) => (
              <button
                key={letter}
                type="button"
                className={`${styles.initial} ${letter === initial ? styles.initialOn : ''}`}
                onClick={() => setInitial((cur) => (cur === letter ? '' : letter))}
              >
                {letter}
              </button>
            ))}
          </div>
        )}

        <div ref={listRef} className={styles.listScroll}>
          <div className={styles.list}>
            {visible.map((shop) => {
              const imgs = padImages(shopImages(shop), noImage, 2);
              return (
                <button
                  type="button"
                  key={shop.id}
                  className={styles.card}
                  onClick={() => onOpen(shop)}
                >
                  <div className={styles.info}>
                    <div className={styles.nameRow}>
                      <span className={styles.name}>{shopName(shop, lang)}</span>
                      <span className={`${styles.cat} ${wide ? styles.catLong : ''}`}>
                        <span className={styles.dot} />
                        {shopSecondCategory(shop, lang)}
                      </span>
                    </div>
                    <p className={styles.address}>{shopAddress(shop, lang)}</p>
                    <p className={styles.desc}>{shopDescription(shop, lang)}</p>
                  </div>
                  <div className={styles.photos}>
                    {imgs.map((src, j) => (
                      <div key={j} className={styles.thumb}>
                        <img src={src} alt="" draggable={false} loading="lazy" />
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {visible.length > 0 && (
        <>
          <button
            type="button"
            className={`${styles.scrollBtn} ${styles.scrollUp}`}
            onClick={() => listRef.current?.scrollBy({ top: -SCROLL_STEP, behavior: 'smooth' })}
            aria-label="위로"
          >
            <ScrollArrow />
          </button>
          <button
            type="button"
            className={`${styles.scrollBtn} ${styles.scrollDown}`}
            onClick={() => listRef.current?.scrollBy({ top: SCROLL_STEP, behavior: 'smooth' })}
            aria-label="아래로"
          >
            <ScrollArrow />
          </button>
        </>
      )}
    </>
  );
}
