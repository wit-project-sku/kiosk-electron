import type { ReactNode, Ref } from 'react';
import styles from './NoticeBoard.module.css';

interface NoticeBoardProps {
  label: string;
  /** The board and 더보기 open the same page. Without it both are drawn but inert. */
  onOpen?: () => void;
  moreText: string;
  /** ♿ place inside the taller panel (오산 7894:57182). */
  low?: boolean;
  /** The board's own layout class; may also set the `--board-*` variables. */
  className?: string;
  /** Sets the `--more-*` variables this site's frame draws differently. */
  moreClassName?: string;
  boardRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}

/**
 * The plate inside a home's NoticePanel and the 더보기 under it. What the plate holds is the site's:
 * 오늘의 상점, 도로교통상황, 운항 정보, 상영 시간표.
 *
 * Drawn as a sibling after the panel, in the home's coordinates: the panel clips its overflow.
 */
export function NoticeBoard({
  label,
  onOpen,
  moreText,
  low = false,
  className = '',
  moreClassName = '',
  boardRef,
  children,
}: NoticeBoardProps): JSX.Element {
  return (
    <>
      {/* A div, not a <button>: the board's title is a <p>, which a button may not contain. */}
      <div
        ref={boardRef}
        className={`${styles.board} ${low ? styles.boardLow : ''} ${className}`}
        role={onOpen ? 'button' : 'group'}
        aria-label={label}
        onClick={onOpen}
        data-testid="notice-board"
      >
        {children}
      </div>

      <button
        type="button"
        className={`${styles.more} ${low ? styles.moreLow : ''} ${moreClassName}`}
        onClick={onOpen}
        disabled={!onOpen}
      >
        <span className={styles.moreHit}>
          <span className={styles.moreArrow}>
            <svg viewBox="0 0 42 34" className={styles.triangle} aria-hidden="true">
              <path d="M20.7847 33.75L0 0H41.5693L20.7847 33.75Z" />
            </svg>
          </span>
          <span className={styles.moreText}>{moreText}</span>
        </span>
      </button>
    </>
  );
}
