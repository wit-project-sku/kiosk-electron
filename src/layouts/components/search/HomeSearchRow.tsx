import { useLang } from '@renderer/lib/i18n';
import { searchIconProps } from '../keyboard/searchIcon';
import { langCode } from '../langCode';
import { SearchIcon } from '../SearchIcon';
import type { SearchTyping } from './useSearchTyping';
import styles from './HomeSearchRow.module.css';

interface HomeSearchRowProps {
  /** useHomeSearch's or useSearchTyping's. */
  search: SearchTyping;
  placeholder: string;
  homeIcon: string | undefined;
  /** Without it the disc is only drawn. */
  onHome?: () => void;
  onLanguage: () => void;
  /** ♿'s row: lower and shorter, with no home button. */
  low?: boolean;
}

/** The home's search row on every site: 홈, the field with its magnifier, and the language button. */
export function HomeSearchRow({
  search,
  placeholder,
  homeIcon,
  onHome,
  onLanguage,
  low = false,
}: HomeSearchRowProps): JSX.Element {
  const lang = useLang();
  const { query, typing, openKeyboard, applyKey } = search;
  const homeArt = homeIcon && (
    <img src={homeIcon} alt="" className={styles.homeImg} draggable={false} />
  );
  return (
    <div className={`${styles.searchRow} ${low ? styles.low : ''}`}>
      {onHome ? (
        <button type="button" className={styles.home} onClick={onHome} aria-label="홈">
          {homeArt}
        </button>
      ) : (
        <div className={styles.home}>{homeArt}</div>
      )}

      <div className={styles.searchField} onClick={openKeyboard} role="button">
        <span className={`${styles.text} ${query ? styles.value : ''}`}>
          {query || placeholder}
          {typing && <span className={styles.caret} />}
        </span>
        <SearchIcon className={styles.icon} {...searchIconProps(query, applyKey, openKeyboard)} />
      </div>

      <button type="button" className={styles.lang} onClick={onLanguage} aria-label="언어선택">
        {langCode(lang)}
      </button>
    </div>
  );
}
