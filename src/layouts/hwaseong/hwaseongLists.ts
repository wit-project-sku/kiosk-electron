import type { CSSProperties } from 'react';

/** The card of its lists and its 검색. */
export const HWASEONG_CARD_VARS = {
  '--card-font': "'Pretendard', var(--kiosk-font, sans-serif)",
  '--card-photo-gap': '4px',
} as CSSProperties;

/**
 * 7918:123478's values for PlaceList. ♿ (7918:123591): HwaseongKiosk moves the page down by
 * --hwaseong-mode-push, so the foot gives it back and ▲▼ stay where they are.
 */
export const HWASEONG_LIST_VARS = {
  ...HWASEONG_CARD_VARS,
  '--list-font': "'Pretendard', var(--kiosk-font, sans-serif)",
  '--list-foot': '4px',
  '--list-max': '2589px',
  '--list-initial': '60px',
  '--list-low-foot': 'calc(130px + var(--hwaseong-mode-push, 0px))',
  '--list-low-max': '2468px',
  '--list-low-gap': '54px',
  '--list-low-rows-gap': '127px',
  '--scroll-shift': 'calc(-1 * var(--hwaseong-mode-push, 0px))',
} as CSSProperties;
