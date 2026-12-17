import type { CSSProperties } from 'react';
import type { DetailItem } from '@renderer/store/detailStore';
import { shopDetailItem } from '@layouts/components/shops/spotDetail';

/** The 상세 payload for one shop. 오색시장's 상세 draws no walking route; the course adds its own. */
export const osanShopDetail = (...args: Parameters<typeof shopDetailItem>): DetailItem => ({
  ...shopDetailItem(...args),
  route: null,
});

/** 7812:105263's values for SpotDetailCard. OsanKiosk moves the page in ♿; the promo stays. */
export const OSAN_DETAIL_VARS = {
  '--detail-font': "'Pretendard', var(--kiosk-font, sans-serif)",
  '--detail-ratings': 'center',
  '--insa-banner-reserve': 'calc(573px + var(--osan-mode-push, 0px))',
} as CSSProperties;

/** 7838:116041: from a list the card starts at y977, not 700. */
export const OSAN_LIST_DETAIL_VARS = {
  ...OSAN_DETAIL_VARS,
  '--detail-top': '977px',
} as CSSProperties;
