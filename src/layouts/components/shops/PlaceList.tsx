import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { CHOSUNG_INDEX, type Chosung } from '@renderer/lib/chosung';
import { useLang } from '@renderer/lib/i18n';
import { ui } from '@renderer/lib/uiText';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { useFitText } from '../fitText';
import { PlaceCard, type PlaceCardProps } from './PlaceCard';
import { ScrollButtons } from './ScrollButtons';
import styles from './PlaceList.module.css';

/** One card (390) and the 60 gap under it. */
const CARD_PITCH = 450;
/** Tabs in one row. */
const TAB_COLUMNS = 5;

export interface PlaceRow extends Omit<PlaceCardProps, 'facility'> {
  key: string | number;
}

/** A big tab over the category tabs: one of the lists a page joins (혜화 꿀Pick). */
export interface PlaceGroup {
  id: string;
  label: string;
  selected: boolean;
  onPick: () => void;
}

interface PlaceListProps {
  groups?: readonly PlaceGroup[];
  rows: readonly PlaceRow[];
  /** Category tabs. None: no tab row. */
  tabs?: readonly { id: string; label: string }[];
  tab?: string;
  onTab?: (id: string) => void;
  /** Up to five tabs share the row's width; else each keeps its 340. */
  stretchTabs?: boolean;
  /** The 초성 row, drawn in Korean only: its names are what it indexes. */
  initials?: { value: Chosung | ''; onPick: (initial: Chosung) => void; large?: boolean };
  /** 도와줘 '휴' (7956:75860): one 382×213 photo and a grey third line, cards 50 apart. */
  facility?: boolean;
  /** `--list-*` and `--card-*` values for PlaceList and PlaceCard's styles. */
  vars?: CSSProperties;
}

/** "Животноводство/Мясная лавка" has no break point until the space: let a line end after "/". */
const breakAfterSlash = (text: string): string => text.replace(/\/(?!\s)/g, '/\u200B');

/** Whether `ref`'s one child is taller than its window, as the child grows and shrinks. */
function useOverflows(ref: RefObject<HTMLElement | null>): boolean {
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(() => setOverflows(el.scrollHeight - el.clientHeight > 1));
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [ref]);
  return overflows;
}

/**
 * Category tabs, the 초성 row and the scrolling cards of 인사동, 혜화, 오색시장 and 화성's lists, from
 * y700 down. The page around it — header, background, rail — is the site's, and so is what the
 * rows are: ShopList fills it from the shops API.
 */
export function PlaceList({
  groups = [],
  rows,
  tabs = [],
  tab = '',
  onTab,
  stretchTabs = true,
  initials,
  facility = false,
  vars,
}: PlaceListProps): JSX.Element {
  const lang = useLang();
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  const listRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const initial = initials?.value ?? '';
  const overflows = useOverflows(listRef);

  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [tab, initial]);

  /* Korean category names fit the 340 tab on one line. The other languages wrap in it, and the row
     shrinks together if one still overflows; a word wider than any tab shrinks on its own. */
  const long = lang !== 'ko';
  useFitText(tabsRef, styles.tabLabel, long, 0.72, tabs.map((t) => t.label).join('|'), 'ink', 0.5);

  const oneRow = tabs.length <= TAB_COLUMNS;
  const resultsClass = [
    styles.results,
    lowReach && styles.resultsLow,
    facility && styles.facility,
    long && styles.long,
    (lang === 'ja' || lang === 'zh') && styles.cjk,
  ];

  return (
    <div className={styles.vars} style={vars}>
      <div className={resultsClass.filter(Boolean).join(' ')}>
        {groups.length > 0 && (
          <div className={styles.groups}>
            {groups.map(({ id, label, selected, onPick }) => (
              <button
                key={id}
                type="button"
                className={`${styles.group} ${selected ? styles.groupSelected : ''}`}
                aria-pressed={selected}
                onClick={onPick}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {tabs.length > 0 && (
          <div
            ref={tabsRef}
            className={`${styles.tabs} ${oneRow ? '' : styles.tabsRows} ${oneRow && stretchTabs ? styles.tabsStretch : ''}`}
          >
            {tabs.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={`${styles.tab} ${id === tab ? styles.tabSelected : ''}`}
                onClick={() => onTab?.(id)}
              >
                <span className={styles.tabLabel}>{long ? breakAfterSlash(label) : label}</span>
              </button>
            ))}
          </div>
        )}

        {initials && !long && (
          <div className={`${styles.initials} ${initials.large ? styles.initialsLarge : ''}`}>
            {CHOSUNG_INDEX.map((letter) => (
              <button
                key={letter}
                type="button"
                className={`${styles.initial} ${letter === initial ? styles.initialOn : ''}`}
                onClick={() => initials.onPick(letter)}
              >
                {letter}
              </button>
            ))}
          </div>
        )}

        <div ref={listRef} className={styles.listScroll}>
          <div className={styles.list}>
            {rows.map(({ key, ...row }) => (
              <PlaceCard key={key} {...row} facility={facility} />
            ))}
            {rows.length === 0 && initial && (
              <p className={styles.empty}>{ui('noShopsForInitial', lang)}</p>
            )}
          </div>
        </div>
      </div>

      {overflows && <ScrollButtons target={listRef} step={CARD_PITCH} />}
    </div>
  );
}
