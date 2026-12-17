/**
 * 검색 of 제주 and 롯데 — Figma node 6050:140667 (제주>유산=검색-01).
 *
 * Reached from the home search bar: the home writes the typed query to
 * searchStore on Enter and navigates here, which reads it back and shows the
 * matching shops. The field stays editable so a visitor can re-search in place.
 *
 * Data + behaviour are the shared shop path (searchShops / shopName / … /
 * detailStore) that OsanSearch uses. The page around it, the icons and the copy are the site's.
 */
import {
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { KioskController } from '@renderer/hooks/useKioskController';
import type { Shop } from '@shared/types/shop';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useLanguageStore } from '@renderer/store/languageStore';
import { useSearchStore } from '@renderer/store/searchStore';
import { useDetailStore } from '@renderer/store/detailStore';
import { useShopStore } from '@renderer/store/shopStore';
import { pick, type Lang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import { tExact } from '@renderer/lib/loc';
import {
  searchShops,
  shopAddress,
  shopDescription,
  shopHashtag,
  shopImages,
  shopName,
  shopSecondCategory,
} from '@renderer/lib/shops';
import { ShopCard } from '@layouts/components/ShopCard';
import { FloatingKeyboard } from '@layouts/components/keyboard/FloatingKeyboard';
import { searchIconProps } from '@layouts/components/keyboard/searchIcon';
import { HangulComposer } from '@layouts/components/keyboard/hangul';
import type { KeyAction } from '@layouts/components/keyboard/VirtualKeyboard';
import { typeKey } from '@layouts/components/keyboard/typeKey';
import styles from './ShopSearch.module.css';
import { belowModeBar } from '../barrierFree';

/** What this screen needs from a site's page frame. */
export interface SearchFrameProps {
  controller: KioskController;
  title: string;
  subtitle?: string;
  showBanner?: boolean;
  lowReachModeBar?: boolean;
  lowReachShift?: number;
  children?: ReactNode;
}

/** Everything that differs between the sites sharing this screen. */
export interface SearchSite {
  Frame: ComponentType<SearchFrameProps>;
  icons: { search: string | undefined; scroll: string | undefined };
  /** The empty field's line. */
  placeholder: Partial<Record<Lang, string>>;
  /** The link a shop's 상세 turns into its QR. */
  shopLink: (shop: Shop) => string;
  /** The sheet's line for no results; without it, or while it is empty, "'{query}' 검색 결과가 …". */
  noResult?: (lang: Lang) => string;
  /** Let the voice guide say that nothing was found. */
  speakNoResult?: boolean;
  /** `--search-*` values for ShopSearch.module.css. */
  vars?: CSSProperties;
}

interface Props {
  controller: KioskController;
  site: SearchSite;
}

const T = {
  prompt: {
    ko: '검색어를 입력해보세요',
    en: 'Enter a search term',
    ja: '検索語を入力してください',
    zh: '请输入搜索词',
    vi: 'Nhập từ khóa tìm kiếm',
    th: 'กรุณาป้อนคำค้นหา',
    ru: 'Введите запрос',
    id: 'Masukkan kata pencarian',
  },
  noResult: {
    ko: (q: string) => `'${q}' 검색 결과가 없습니다`,
    en: (q: string) => `No results for '${q}'`,
    ja: (q: string) => `「${q}」の検索結果がありません`,
    zh: (q: string) => `没有'${q}'的搜索结果`,
    vi: (q: string) => `Không có kết quả cho '${q}'`,
    th: (q: string) => `ไม่พบผลลัพธ์สำหรับ '${q}'`,
    ru: (q: string) => `Нет результатов по '${q}'`,
    id: (q: string) => `Tidak ada hasil untuk '${q}'`,
  },
};

/** One scroll-button press moves by a card + its gap. */
const SCROLL_STEP = 590;
/** Mode-bar revision — header and body content drop by the bar height. */
const MODE_BAR = belowModeBar();
const KEYBOARD_TOP = 882;
const KEYBOARD_TOP_LOW = KEYBOARD_TOP + MODE_BAR;

export function ShopSearch({ controller, site }: Props): JSX.Element {
  const lang = useLanguageStore((s) => s.currentLanguage);
  const initialQuery = useSearchStore((s) => s.query);
  const setStoreQuery = useSearchStore((s) => s.setQuery);
  const setDetail = useDetailStore((s) => s.setItem);
  const shops = useShopStore((s) => s.shops);
  const lowReach = useAccessibilityStore((s) => s.lowReach);

  const composer = useRef(new HangulComposer());
  const seeded = useRef(false);
  if (!seeded.current) {
    composer.current.reset(initialQuery);
    seeded.current = true;
  }

  const scrollRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [focused, setFocused] = useState(false);
  // Relevance first (searchShops), then more photos first (4 → 3 → 2 → 1 → 0).
  // Stable within the same count so title/tag/description ranking still holds.
  const results = useMemo(() => {
    const found = searchShops(shops, query, lang);
    return [...found].sort((a, b) => shopImages(b).length - shopImages(a).length);
  }, [shops, query, lang]);

  const applyKey = (action: KeyAction): void => {
    const c = composer.current;
    if (action.type !== 'enter') {
      typeKey(c, action);
      setQuery(c.value);
      return;
    }
    const entered = c.value.trim();
    setStoreQuery(entered);
    setFocused(false);
    setQuery(c.value);
    /* VideoSubtitle_귀이, 재생조건 "검색창 -> 검색어 입력 후 엔터":
       Search_Enter plays while the result list is up. Clearing the query
       hands the display back to the screen's own Search clip. */
    void window.api.kiosk.setScreen(entered ? 'search_enter' : 'search');
  };

  const scrollBy = (delta: number): void =>
    scrollRef.current?.scrollBy({ top: delta, behavior: 'smooth' });

  const openDetail = (shop: Shop): void => {
    setDetail({
      from: 'search',
      shopId: shop.id,
      // The detail header reads "검색 > 상세" per the Figma, so the source label
      // is the screen name — not the shop's base category.
      title: '검색',
      name: shopName(shop, lang),
      category: shopSecondCategory(shop, lang),
      photos: shopImages(shop),
      address: shopAddress(shop, lang),
      hours: shop.openTime ?? '',
      phone: shop.tel ?? '',
      description: shopDescription(shop, lang),
      tags: shopHashtag(shop, lang),
      rating: shop.naverRating != null ? String(shop.naverRating) : '',
      instagram: '',
      blogReviews: site.shopLink(shop),
      rentcarRoute: shop.route ?? null,
    });
    controller.navigate('detail', '검색 상세');
  };

  return (
    /* Mode-bar revision (6336:100835): bar at y0, header at y113 — content
       drops +113 with the header (the list screens). */
    <site.Frame
      controller={controller}
      title="검색"
      /* Localization_Jeju's Search_Result_Subtitle — the page's own row, 8/8.
         The authored line only covers an empty cell. Passed as a prop rather
         than left to the header so that fallback stays on this page: 검색 is
         Insadong's, 오산's and 화성's header id too (see EXTRA_SUBTITLE_KEYS). */
      subtitle={tExact('Search_Result_Subtitle', lang) || ui('searchSubtitle', lang)}
      showBanner={false}
      lowReachModeBar
      lowReachShift={MODE_BAR}
    >
      <div
        className={`${styles.scroll} ${lowReach ? styles.scrollLow : ''}`}
        ref={scrollRef}
        style={site.vars}
      >
        <div className={styles.searchRow}>
          <div className={styles.searchField} role="button" onClick={() => setFocused(true)}>
            <span className={`${styles.searchText} ${query ? styles.searchValue : ''}`}>
              {query || pick(site.placeholder, lang)}
              {focused && <span className={styles.caret} />}
            </span>
            {site.icons.search && (
              <img
                src={site.icons.search}
                alt=""
                className={styles.searchIcon}
                draggable={false}
                {...searchIconProps(query, applyKey, () => setFocused(true))}
              />
            )}
          </div>
        </div>

        {results.length > 0 ? (
          <div className={styles.list}>
            {results.map((shop) => (
              <ShopCard
                key={shop.id}
                shop={shop}
                lang={lang}
                query={query}
                onClick={() => openDetail(shop)}
              />
            ))}
          </div>
        ) : (
          <p
            className={styles.empty}
            data-voice-state={query && site.speakNoResult ? 'empty' : undefined}
          >
            {query ? site.noResult?.(lang) || pick(T.noResult, lang)(query) : pick(T.prompt, lang)}
          </p>
        )}
      </div>

      <button
        type="button"
        className={`${styles.scrollBtn} ${styles.scrollUp} ${lowReach ? styles.scrollUpLow : ''}`}
        onClick={() => scrollBy(-SCROLL_STEP)}
        aria-label="위로"
      >
        {site.icons.scroll && (
          <img src={site.icons.scroll} alt="" className={styles.scrollBtnImg} draggable={false} />
        )}
      </button>
      <button
        type="button"
        className={`${styles.scrollBtn} ${styles.scrollDown} ${lowReach ? styles.scrollDownLow : ''}`}
        onClick={() => scrollBy(SCROLL_STEP)}
        aria-label="아래로"
      >
        {site.icons.scroll && (
          <img src={site.icons.scroll} alt="" className={styles.scrollBtnImg} draggable={false} />
        )}
      </button>

      <FloatingKeyboard
        open={focused}
        onKey={applyKey}
        onClose={() => setFocused(false)}
        lang={lang}
        top={lowReach ? KEYBOARD_TOP_LOW : KEYBOARD_TOP}
      />
    </site.Frame>
  );
}
