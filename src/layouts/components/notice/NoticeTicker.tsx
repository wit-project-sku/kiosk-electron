import { useLayoutEffect, useRef, useState } from 'react';
import { looped, type Roll } from './useRoll';
import styles from './NoticeTicker.module.css';

/** Between two lines, so that the marks Thai stacks over the next one stay out of the window. */
const LINE_GAP = 40;

interface NoticeTickerProps {
  /** The lines in order. One line just sits still. */
  texts: readonly string[];
  /** The text style (font, width, line height) — NoticePanel's `.text`. */
  className: string | undefined;
  roll: Roll;
}

/**
 * Notice copy that rolls to its next line every minute: the line in view moves up and out while
 * the next comes in from below, then the last rolls back round to the first (혜화, 2026-12-22).
 *
 * Every line takes the height of the tallest, so a roll is always one step whatever the language;
 * a shorter line sits at its top, so the gap under the title stays the same for every line.
 * Only the line in view is read out and carries `data-testid="home-notice"`.
 */
export function NoticeTicker({ texts, className, roll }: NoticeTickerProps): JSX.Element {
  const { step, rolling, onRolled } = roll;
  const lines = looped(texts);
  const [height, setHeight] = useState<number | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const key = texts.join('\u0000');

  // Every line as tall as the tallest, measured from the copy itself, again when the font or --fit changes.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const measure = (): void => {
      const inner = [...track.querySelectorAll<HTMLElement>('[data-line]')];
      const tallest = Math.max(0, ...inner.map((el) => el.offsetHeight));
      setHeight(tallest > 0 ? tallest : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const el of track.querySelectorAll('[data-line]')) observer.observe(el);
    return () => observer.disconnect();
  }, [key]);

  return (
    <div className={styles.textWindow} style={height ? { height } : undefined}>
      <div
        ref={trackRef}
        className={rolling ? `${styles.track} ${styles.rolling}` : styles.track}
        style={{ transform: height ? `translateY(${-step * (height + LINE_GAP)}px)` : undefined }}
        onTransitionEnd={onRolled}
      >
        {lines.map((text, i) => (
          <p
            key={i}
            className={className}
            style={height ? { height: height + LINE_GAP } : undefined}
            aria-hidden={i !== step}
            data-testid={i === step ? 'home-notice' : undefined}
          >
            <span className={styles.line} data-line>
              {text}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}
