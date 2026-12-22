import { useRotatingBanner } from '@renderer/hooks/useRotatingBanner';
import styles from './PromoBanner.module.css';

export interface PromoBannerProps {
  onClick: () => void;
  /** Its y under ♿ on the pages that move it; the foot of the page otherwise. */
  top?: number;
}

/** The promo at the foot of a page: the server's banners, else the site's own art. */
export function PromoBanner({
  onClick,
  top,
  fallback,
}: PromoBannerProps & { fallback: string | undefined }): JSX.Element | null {
  const src = useRotatingBanner(fallback);
  if (!src) return null;
  return (
    <button
      type="button"
      className={styles.banner}
      style={{ top }}
      onClick={onClick}
      aria-label="가상 한복 체험"
    >
      <img className={styles.bannerImg} src={src} alt="" draggable={false} />
    </button>
  );
}
