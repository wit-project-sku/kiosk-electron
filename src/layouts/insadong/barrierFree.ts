import type { CSSProperties } from 'react';
import { MODE_BAR_HEIGHT } from '@layouts/components/barrierFree';

const BAR = `${MODE_BAR_HEIGHT}px`;

/**
 * ♿ stack for 상세 — the bar, the promo flush under it, then the header.
 *
 * The SAME shape as `.shiftBanner` in barrierFree.module.css, which is what
 * 이벤트 and 위드마켓 already use, so every ♿ page that carries a promo now
 * carries it in the same place. 상세 used to be the exception: 7574:71342 draws
 * its promo at the foot (y3267) and this used to match the frame, which left a
 * visitor in ♿ with the promo out of reach at the bottom of one screen and
 * under their hand at the top of the next.
 *
 * Costs the card nothing. `.content` trades its 573px bottom reserve for the
 * 573 the header gains, so the detail card keeps exactly the 2421.24px it had.
 */
export const DETAIL_LOW_REACH_STYLE = {
  '--insa-mode-bar': BAR,
  '--insa-header-shift': `calc(${BAR} + 573px)`,
  '--insa-banner-top': BAR,
  '--insa-banner-reserve': '0px',
} as CSSProperties;
