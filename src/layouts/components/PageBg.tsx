import styles from './PageBg.module.css';

interface PageBgProps {
  src: string | undefined;
  /** Over the white page. 1 where the art already has its own fade. */
  opacity?: number;
}

/** A content page's background picture. It stays put while ♿ moves the page down. */
export function PageBg({ src, opacity = 1 }: PageBgProps): JSX.Element {
  return (
    <div className={styles.bg} aria-hidden>
      {src && <img className={styles.img} style={{ opacity }} src={src} alt="" draggable={false} />}
    </div>
  );
}
