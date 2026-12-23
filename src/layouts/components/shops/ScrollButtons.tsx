import type { CSSProperties, RefObject } from 'react';
import styles from './ScrollButtons.module.css';

interface ScrollButtonsProps {
  target: RefObject<HTMLElement | null>;
  /** Artboard px per tap. */
  step: number;
  /** Where they stand, when not at 2103 / 2223: see scrollPlaces.ts. */
  vars?: CSSProperties;
}

/** The disc with a chevron (Figma Group 310), in the site's main colour. */
function ScrollArrow(): JSX.Element {
  return (
    <svg viewBox="0 0 85 85" className={styles.image} aria-hidden="true">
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

/** The up and down buttons in the right gutter of a scrolling list. */
export function ScrollButtons({ target, step, vars }: ScrollButtonsProps): JSX.Element {
  const scroll = (top: number): void => target.current?.scrollBy({ top, behavior: 'smooth' });
  return (
    <>
      <button
        type="button"
        className={`${styles.button} ${styles.up}`}
        style={vars}
        onClick={() => scroll(-step)}
        aria-label="위로"
      >
        <ScrollArrow />
      </button>
      <button
        type="button"
        className={`${styles.button} ${styles.down}`}
        style={vars}
        onClick={() => scroll(step)}
        aria-label="아래로"
      >
        <ScrollArrow />
      </button>
    </>
  );
}
