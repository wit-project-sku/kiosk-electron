/**
 * 공통/네비게이션 메뉴/항목 (Figma 10128:21430): one menu row — the name (64 Bold), then a 4 × 50
 * bar tilted 14° and a short description (44 Medium), 40 apart, 76 tall, in the panel's white. NavMenu stacks
 * them; the row itself only knows its words and its tap.
 */
import styles from './NavMenuRow.module.css';

export interface NavMenuRowProps {
  title: string;
  /** The line after the bar; without it the row is the name alone. */
  subtitle?: string;
  onClick: () => void;
}

export function NavMenuRow({ title, subtitle, onClick }: NavMenuRowProps): JSX.Element {
  return (
    <button type="button" className={styles.item} onClick={onClick}>
      <span className={styles.title}>{title}</span>
      {subtitle && (
        <span className={styles.sub}>
          <span className={styles.bar} />
          {subtitle}
        </span>
      )}
    </button>
  );
}
