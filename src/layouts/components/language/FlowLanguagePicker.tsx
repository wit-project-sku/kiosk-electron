import { LANG_META } from './languages';
import { useLanguagePicker } from './useLanguagePicker';

interface FlowLanguagePickerProps {
  kioskId: string;
  /** The site's stylesheet: the frames differ in colours and a few metrics. */
  styles: Readonly<Record<string, string>>;
  labels: { now: string; change: string };
  icons: { selected: string | undefined; idle: string | undefined };
  /** Extra class on the area, for ♿. */
  areaClassName?: string;
}

const cx = (...names: (string | undefined | false)[]): string => names.filter(Boolean).join(' ');

/** 언어선택 body of 인사동, 오색시장 and 화성휴게소: 현재 언어, then the list the CSS lays in two columns. */
export function FlowLanguagePicker({
  kioskId,
  styles,
  labels,
  icons,
  areaClassName,
}: FlowLanguagePickerProps): JSX.Element {
  const { current, options, choose } = useLanguagePicker(kioskId);
  const currentMeta = LANG_META[current];
  return (
    <div className={cx(styles.area, areaClassName)}>
      <section className={cx(styles.section, styles.sectionNow)}>
        <div className={cx(styles.label, styles.labelNow)}>
          <span className={styles.bar} />
          {labels.now}
        </div>
        <div className={styles.currentCard}>
          <div className={styles.currentRow}>
            <span className={cx(styles.pill, styles.pillOn)}>{currentMeta.code}</span>
            <span className={styles.currentName}>{currentMeta.name}</span>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={cx(styles.label, styles.labelChange)}>
          <span className={styles.bar} />
          {labels.change}
        </div>
        <div className={styles.list}>
          {options.map((code) => {
            const meta = LANG_META[code];
            const selected = code === current;
            const tick = selected ? icons.selected : icons.idle;
            return (
              <button
                key={code}
                type="button"
                className={cx(styles.card, selected && styles.cardOn)}
                onClick={() => choose(code)}
                aria-pressed={selected}
              >
                <span className={styles.cardRow}>
                  <span className={styles.cardLeft}>
                    <span className={cx(styles.pill, selected ? styles.pillOn : styles.pillOff)}>
                      {meta.code}
                    </span>
                    <span className={styles.langName}>{meta.name}</span>
                  </span>
                  {tick && <img className={styles.check} src={tick} alt="" draggable={false} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
