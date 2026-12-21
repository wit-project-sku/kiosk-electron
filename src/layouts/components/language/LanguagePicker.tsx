import type { CSSProperties } from 'react';
import type { SupportedLanguage } from '@shared/types/kiosk';
import { useLang } from '@renderer/lib/i18n';
import { t } from '@renderer/lib/loc';
import { LANG_META } from './languages';
import { useLanguagePicker } from './useLanguagePicker';
import styles from './LanguagePicker.module.css';

interface LanguagePickerProps {
  kioskId: string;
  icons: { selected: string | undefined; idle: string | undefined };
  /** Fill of the current language's card and of the chosen one. */
  selectedTint: string;
  /** The two headings, where the sheet's Language_* rows are not used as they are. */
  labels?: { now: string; change: string };
  /** How far ♿ moves the picker down, where the page frame does not do it. */
  shift?: string;
  /** 오색시장 and 화성's frames set the cards in Noto Sans. */
  notoCards?: boolean;
}

/** Sheet labels carry a leading '* ' marker that must not reach the screen. */
const clean = (s: string): string => s.replace(/^\s*\*\s*/, '');

/**
 * The language's name as the voice says it, in the visitor's own language: the name on the card is
 * written in the language itself, which the visitor's voice cannot pronounce.
 */
function spokenName(code: SupportedLanguage, visitor: string): string {
  try {
    const names = new Intl.DisplayNames([visitor.replace('_', '-')], {
      type: 'language',
      fallback: 'none',
    });
    return names.of(code.replace('_', '-')) ?? LANG_META[code].name;
  } catch {
    return LANG_META[code].name;
  }
}

/** Card columns and row pitch, from the area's own edge. */
const CARD_COL_X = [0, 945];
const CARD_ROW_STEP = 420;

/** 언어선택 body of every site: cards pinned to two columns, filled top to bottom. */
export function LanguagePicker({
  kioskId,
  icons,
  selectedTint,
  labels,
  shift,
  notoCards = false,
}: LanguagePickerProps): JSX.Element {
  const { current, options, choose } = useLanguagePicker(kioskId);
  const lang = useLang();
  const currentMeta = LANG_META[current];
  const perColumn = Math.ceil(options.length / CARD_COL_X.length);

  return (
    <div
      className={`${styles.area} ${notoCards ? styles.noto : ''}`}
      style={{ '--lang-selected': selectedTint, '--lang-shift': shift } as CSSProperties}
    >
      <div className={`${styles.label} ${styles.labelCurrent}`}>
        <span className={styles.labelBar} />
        <p className={styles.labelText}>{labels?.now ?? clean(t('Language_Now_Language', lang))}</p>
      </div>
      <div className={styles.currentCard}>
        <div className={styles.cardLeft}>
          <span className={`${styles.pill} ${styles.pillOn}`}>{currentMeta.code}</span>
          <p className={styles.langName}>{currentMeta.name}</p>
        </div>
      </div>

      <div className={`${styles.label} ${styles.labelTarget}`}>
        <span className={styles.labelBar} />
        <p className={styles.labelText}>
          {labels?.change ?? clean(t('Language_Target_Language', lang))}
        </p>
      </div>
      <div className={styles.grid}>
        {options.map((code, i) => {
          const meta = LANG_META[code];
          const selected = code === current;
          const check = selected ? icons.selected : icons.idle;
          return (
            <button
              key={code}
              type="button"
              className={`${styles.card} ${selected ? styles.cardSelected : ''}`}
              style={{
                left: CARD_COL_X[Math.floor(i / perColumn)],
                top: (i % perColumn) * CARD_ROW_STEP,
              }}
              onClick={() => choose(code)}
              aria-pressed={selected}
              data-voice-label={spokenName(code, lang)}
            >
              <span className={styles.cardLeft}>
                <span className={`${styles.pill} ${selected ? styles.pillOn : styles.pillOff}`}>
                  {meta.code}
                </span>
                <span className={styles.langName}>{meta.name}</span>
              </span>
              {check && <img src={check} alt="" className={styles.check} draggable={false} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
