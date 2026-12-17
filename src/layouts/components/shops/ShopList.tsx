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
  stripPrefix,
} from '@renderer/lib/shops';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useShopStore } from '@renderer/store/shopStore';
import type { KioskScreenId } from '@shared/types/kiosk';
import type { Shop } from '@shared/types/shop';
import { useFitText } from '../fitText';
import { ScrollButtons } from './ScrollButtons';
import styles from './ShopList.module.css';

interface ShopListProps {
  /** The screen showing the list — names the customer display's clip. */
  screen: KioskScreenId;
  /** witteria `baseCategoryKr` of the rows to list. */
  baseCategory: string;
  /** List only this second category (Korean, without its number), and draw no tabs. */
  category?: string;
  /** The tab to put first, ahead of the server's order (Korean, without its number). */
  firstTab?: string;
  /** The tab open on entry, in its place (Korean, without its number). Default: the first. */
  openTab?: string;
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

/**
 * Body of 인사동 and 혜화's 뭐먹지 / 뭐사지 (and 인사동's 숙박): category tabs, the 초성 row and the
 * scrolling cards, from y700 down. The page around it — header, background, rail — is the site's.
 * Rows come from the witteria shops API (cached), by base category and the chosen second category.
 */
export function ShopList({
  screen,
  baseCategory,
  category,
  firstTab,
  openTab,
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

  const baseShops = useMemo(
    () =>
      shopsForBase(shops, baseCategory).filter(
        (s) => !category || shopSecondCategory(s, 'ko') === category,
      ),
    [shops, baseCategory, category],
  );

  // Tabs derived from the shops' second categories (localized labels).
  const tabs = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of baseShops) {
      const kr = s.secondCategoryKr;
      if (kr && !map.has(kr)) map.set(kr, shopSecondCategory(s, lang));
    }
    const rank = (kr: string): number =>
      stripPrefix(kr) === firstTab ? 0 : parseInt(kr, 10) || 999;
    return [...map.entries()]
      .map(([kr, label]) => ({ kr, label }))
      .sort((a, b) => rank(a.kr) - rank(b.kr));
  }, [baseShops, lang, firstTab]);

  const entryTab = tabs.find((tab) => stripPrefix(tab.kr) === openTab) ?? tabs[0];
  const activeKr = selected || entryTab?.kr || '';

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
        {!category && (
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
        )}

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

      {visible.length > 0 && <ScrollButtons target={listRef} step={SCROLL_STEP} />}
    </>
  );
}
