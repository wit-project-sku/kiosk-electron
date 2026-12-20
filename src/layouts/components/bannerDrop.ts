import type { CSSProperties } from 'react';
import { useAccessibilityStore } from '@renderer/store/accessibilityStore';
import { LOW_REACH_BANNER_HEIGHT } from './barrierFree';

const DROP = `${LOW_REACH_BANNER_HEIGHT}px`;

const STANDING: CSSProperties = { display: 'contents' };
/** --page-header-shift moves the header and body, --insa-* the shared 상세 card. */
const LOW = {
  display: 'contents',
  '--page-header-shift': DROP,
  '--insa-header-shift': DROP,
  '--insa-banner-reserve': 'var(--osan-mode-push, var(--hwaseong-mode-push, 0px))',
} as CSSProperties;

/**
 * For the wrapper of an 오색시장 or 화성 page with a banner: under ♿ their Kiosk has already moved
 * the page down by the mode bar, and this moves header and body on by the banner's 573.
 */
export function useBannerDrop(): CSSProperties {
  return useAccessibilityStore((s) => s.lowReach) ? LOW : STANDING;
}
