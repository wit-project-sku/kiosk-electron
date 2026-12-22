import styles from './ModeBar.module.css';

interface ModeBarProps {
  /** The line it says — see barrierFreeTitle. */
  title: string;
  /** Stacking on the page that draws it; it has to clear whatever that page puts at the top. */
  layer?: number | 'auto';
  /** Only for a site whose frames set the bar in another font than its theme's. */
  fontFamily?: string;
}

/** "지금은 베리어프리 모드입니다." — the ♿ bar across the top of every site's low-reach pages. */
export function ModeBar({ title, layer = 6, fontFamily }: ModeBarProps): JSX.Element {
  return (
    <div className={styles.bar} style={{ zIndex: layer, fontFamily }}>
      {title}
    </div>
  );
}
