import type { ReactNode } from 'react';

interface HomeCardProps {
  /** The home's stylesheet: card, cardTitle, cardSub, cardText and the variant. */
  styles: Readonly<Record<string, string>>;
  /** Class of the card's own position, width and art box. */
  variant: string;
  title: ReactNode;
  sub: string;
  /** Any language but Korean: title and subtitle become one centred column that may wrap. */
  wide: boolean;
  art: ReactNode;
  onClick: () => void;
}

/**
 * One of the three feature cards under a home's search row (뭐하지 · 마켓 · 이벤트).
 *
 * Korean keeps the frames' two pinned lines. In every other language a title that wraps pushes its
 * subtitle down instead of running past the art or out of the card. The size, type and colours the
 * sites share are in homeCardBase.module.css.
 */
export function HomeCard({
  styles,
  variant,
  title,
  sub,
  wide,
  art,
  onClick,
}: HomeCardProps): JSX.Element {
  const copy = (
    <>
      <span className={styles.cardTitle}>{title}</span>
      <span className={styles.cardSub}>{sub}</span>
    </>
  );
  return (
    <button type="button" className={`${styles.card} ${styles[variant]}`} onClick={onClick}>
      {wide ? <span className={styles.cardText}>{copy}</span> : copy}
      {art}
    </button>
  );
}
