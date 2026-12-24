import type { CSSProperties, ReactNode } from 'react';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { LOW_REACH_BANNER_HEIGHT, MODE_BAR_HEIGHT } from './barrierFree';
import styles from './BannerSlot.module.css';

/** The foot of the 3840 artboard, less the banner's 573. */
const FOOT_TOP = 3267;

export interface BannerSlotProps {
  /** Nothing is drawn without one. */
  src: string | undefined;
  /** Makes the banner a button; `label` is its name. */
  onClick?: () => void;
  label?: string;
  /** Keep the banner at the foot under ♿: only for a page without room to drop by its 573. */
  atFoot?: boolean;
  /** ♿ on a page with no room for the bar as well: the banner fills what the bar leaves of its 573. */
  cropped?: boolean;
  /** z-index, where the banner has to clear something on its page. */
  layer?: number;
  /** Drawn over the art, in the banner's own coordinates. */
  children?: ReactNode;
}

/**
 * The one place a page's banner sits: the foot of the page, or flush under the mode bar in ♿. The
 * page moves its header down to belowModeBar(LOW_REACH_BANNER_HEIGHT) to make room.
 */
export function BannerSlot({
  src,
  onClick,
  label,
  atFoot = false,
  cropped = false,
  layer,
  children,
}: BannerSlotProps): JSX.Element | null {
  const lowReach = useAccessibilityStore((s) => s.lowReach);
  if (!src) return null;
  const underBar = lowReach && !atFoot;
  const style = {
    '--banner-top': `${underBar ? MODE_BAR_HEIGHT : FOOT_TOP}px`,
    height: LOW_REACH_BANNER_HEIGHT - (underBar && cropped ? MODE_BAR_HEIGHT : 0),
    zIndex: layer,
  } as CSSProperties;
  const content = (
    <>
      <img className={styles.art} src={src} alt="" draggable={false} />
      {children}
    </>
  );
  return onClick ? (
    <button
      type="button"
      className={styles.slot}
      style={style}
      onClick={onClick}
      aria-label={label}
      data-banner
    >
      {content}
    </button>
  ) : (
    <div className={styles.slot} style={style} data-banner>
      {content}
    </div>
  );
}
