import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import styles from './NoticeTicker.module.css';

/** How long each line stays, and how long the roll to the next one takes. */
const HOLD_MS = 4000;
const ROLL_MS = 600;

interface NoticeTickerProps {
  /** The lines in order. One line just sits still. */
  texts: readonly string[];
  /** The text style (font, width, line height) — NoticePanel's `.text`. */
  className: string | undefined;
  holdMs?: number;
}

/**
 * Notice copy that rolls to its next line every 4 seconds: the line in view moves up and out while
 * the next comes in from below, then the last rolls back round to the first (혜화, 2026-12-22).
 *
 * Every line takes the height of the tallest, so a roll is always one step whatever the language;
 * a shorter line sits at its top, so the gap under the title stays the same for every line.
 * Only the line in view is read out and carries `data-testid="home-notice"`.
 */
export function NoticeTicker({ texts, className, holdMs = HOLD_MS }: NoticeTickerProps): JSX.Element {
  const count = texts.length;
  // The first line again at the end, so the roll from the last back to the first is downward too.
  const lines = count > 1 ? [...texts, texts[0] ?? ''] : texts;
  const [step, setStep] = useState(0);
  const [rolling, setRolling] = useState(true);
  const [height, setHeight] = useState<number | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const key = texts.join('\u0000');

  // A new language or new lines start again from the first.
  useEffect(() => {
    setRolling(false);
    setStep(0);
  }, [key]);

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

  useEffect(() => {
    if (count < 2) return undefined;
    const id = setInterval(() => {
      setRolling(true);
      setStep((s) => s + 1);
    }, holdMs);
    return () => clearInterval(id);
  }, [count, holdMs, key]);

  // After rolling onto the copy of the first line, jump back to the real one without a roll.
  const onRolled = (): void => {
    if (step < count) return;
    setRolling(false);
    setStep(0);
  };

  return (
    <div className={styles.window} style={height ? { height } : undefined}>
      <div
        ref={trackRef}
        className={styles.track}
        style={{
          transform: height ? `translateY(${-step * height}px)` : undefined,
          transition: rolling ? `transform ${ROLL_MS}ms ease-in-out` : 'none',
        }}
        onTransitionEnd={onRolled}
      >
        {lines.map((text, i) => (
          <p
            key={i}
            className={className}
            style={height ? { height } : undefined}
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
