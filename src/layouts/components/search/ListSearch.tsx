import { useRef, type CSSProperties } from 'react';
import { highlightMatch } from '@renderer/lib/highlightMatch';
import { pick, useLang, type Lang } from '@renderer/lib/i18n';
import {
  padImages,
  searchShops,
  shopAddress,
  shopDescription,
  shopImages,
  shopName,
  shopSecondCategory,
} from '@renderer/lib/shops';
import { useSearchStore } from '@renderer/store/searchStore';
import { useShopStore } from '@renderer/store/shopStore';
import type { Shop } from '@shared/types/shop';
import { SearchIcon } from '../SearchIcon';
import { FloatingKeyboard } from '../keyboard/FloatingKeyboard';
import { searchIconProps } from '../keyboard/searchIcon';
import { ScrollButtons } from '../shops/ScrollButtons';
import { NO_RESULT, SEARCH_PROMPT } from './searchCopy';
import { useSearchTyping } from './useSearchTyping';
import styles from './ListSearch.module.css';

/** One card (390) and the 60 gap under it. */
const CARD_PITCH = 450;

interface ListSearchProps {
  /** The empty field's line. */
  placeholder: string;
  /** The sheet's line for no results; while it is empty, "'{query}' 검색 결과가 …" shows. */
  noResult?: (lang: Lang) => string;
  /** Stands in for a missing photo. */
  noImage: string | undefined;
  onOpen: (shop: Shop) => void;
  /** Artboard y the keyboard opens at: the field's foot, in this page. */
  keyboardTop: number;
  lightBackspace?: boolean;
  /** Cards per tap of ▲/▼. */
  scrollCards?: number;
  /** Languages longer than Korean wrap, and the card grows; else they end in "…". */
  wrapLong?: boolean;
  /** The customer display has a clip for the result list (Search_Enter). */
  resultClip?: boolean;
  /** `--search-*` values for ListSearch.module.css. */
  vars?: CSSProperties;
}

/**
 * Body of 인사동, 오색시장, 화성 and 혜화's 검색 (Figma 7574:71201 · 7812:107004 · 7909:106538):
 * the field the home's search lands on, and the matching shops under it. The page around it —
 * header, background, rail — is the site's. 제주 and 롯데 draw ShopSearch.
 */
export function ListSearch({
  placeholder,
  noResult,
  noImage,
  onOpen,
  keyboardTop,
  lightBackspace,
  scrollCards = 1,
  wrapLong = false,
  resultClip = false,
  vars,
}: ListSearchProps): JSX.Element {
  const lang = useLang();
  const shops = useShopStore((s) => s.shops);
  const initialQuery = useSearchStore((s) => s.query);
  const setStoreQuery = useSearchStore((s) => s.setQuery);
  const listRef = useRef<HTMLDivElement>(null);

  const { query, typing, openKeyboard, closeKeyboard, applyKey } = useSearchTyping(
    initialQuery,
    (text) => {
      setStoreQuery(text);
      listRef.current?.scrollTo({ top: 0 });
      /* 재생조건 "검색 후 엔터": it plays while the result list is up; an emptied query hands the
         display back to the screen's own clip. */
      if (resultClip) void window.api.kiosk.setScreen(text ? 'search_enter' : 'search');
    },
  );
  const results = searchShops(shops, query, lang);
  const mark = (text: string): ReturnType<typeof highlightMatch> =>
    highlightMatch(text, query, styles.hl);

  return (
    <div className={styles.vars} style={vars}>
      <div className={`${styles.results} ${wrapLong && lang !== 'ko' ? styles.long : ''}`}>
        <div className={styles.searchRow}>
          <button type="button" className={styles.searchInput} onClick={openKeyboard}>
            <span className={styles.inputTextWrap}>
              <span className={`${styles.inputText} ${query ? styles.inputQuery : ''}`}>
                {query || placeholder}
              </span>
              {typing && <span className={styles.caret} />}
            </span>
            <span className={styles.searchIcon} {...searchIconProps(query, applyKey, openKeyboard)}>
              <SearchIcon className={styles.searchIconSvg} />
            </span>
          </button>
        </div>

        {results.length > 0 ? (
          <div ref={listRef} className={styles.list}>
            {results.map((shop) => {
              const category = shopSecondCategory(shop, lang);
              return (
                <button
                  type="button"
                  key={shop.id}
                  className={styles.card}
                  onClick={() => onOpen(shop)}
                >
                  <div className={styles.info}>
                    <div className={styles.nameRow}>
                      <span className={styles.name}>{mark(shopName(shop, lang))}</span>
                      {category && (
                        <span className={styles.cat}>
                          <span className={styles.dot} />
                          {category}
                        </span>
                      )}
                    </div>
                    <p className={styles.address}>{mark(shopAddress(shop, lang))}</p>
                    <p className={styles.desc}>{mark(shopDescription(shop, lang))}</p>
                  </div>
                  <div className={styles.photos}>
                    {padImages(shopImages(shop), noImage, 2).map((src, i) => (
                      <div key={i} className={styles.thumb}>
                        <img src={src} alt="" draggable={false} loading="lazy" />
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <p className={styles.empty}>
            {query ? noResult?.(lang) || pick(NO_RESULT, lang)(query) : pick(SEARCH_PROMPT, lang)}
          </p>
        )}
      </div>

      {results.length > 0 && (
        <div className={styles.scroll}>
          <ScrollButtons target={listRef} step={CARD_PITCH * scrollCards} />
        </div>
      )}

      <FloatingKeyboard
        open={typing}
        onKey={applyKey}
        onClose={closeKeyboard}
        lang={lang}
        lightBackspace={lightBackspace}
        top={keyboardTop}
      />
    </div>
  );
}
