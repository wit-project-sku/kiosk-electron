import type { CSSProperties } from 'react';

/** ▲▼ in ♿ on 제주 and 롯데: 2223 / 2343, the standing pair 120 lower. */
export const SCROLL_LOW = { '--scroll-shift': '120px' } as CSSProperties;

/** ▲▼ in ♿ on 제주's lists and 검색: 2223 / 2428 (Figma 6442:105429). */
export const SCROLL_LOW_WIDE = { ...SCROLL_LOW, '--scroll-spread': '85px' } as CSSProperties;
