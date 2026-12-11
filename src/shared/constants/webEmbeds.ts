import { getKioskLocation } from '@shared/config/kioskLocations';

/**
 * URLs for screens that embed an existing website inside the kiosk via a
 * <webview>. The sites render into the body region (below InsadongHeader,
 * above the bottom banner — 1820×2250 artboard px).
 *
 * Two location variants exist:
 *   payment있는 곳 — kiosks with payment terminals (witteria / scanner=true)
 *   payment없는 곳 — kiosks without payment (insarang.kr / scanner=false)
 *
 * Switch by swapping the commented line below each key.
 */
/** 위드마켓 (WITStore) for production kiosks. */
export const MARKET_URL = 'https://witmarket.net/#/kiosk/store';

/**
 * 위드마켓 for the BETA channel (dev branch builds): the store's own dev
 * deployment, so beta kiosks test against the store's dev line (2026-12-09).
 * Its CORS origin comes from the beta GitHub Environment's PAYMENT_CORS_ORIGINS.
 */
export const MARKET_URL_BETA = 'https://dev.witmarket.net/#/kiosk/store';

/**
 * The store URL for this build. Read once, when the module loads, from the
 * `betaChannel` flag the main process puts in the bootstrap payload — the preload
 * exposes `__INITIAL_STATE__` before any page script runs, so the layouts' module
 * level WEB_SCREENS tables see the right host. Without that payload (the customer
 * display, unit tests, the main process) it is the production store.
 */
export function marketUrlFor(betaChannel: boolean): string {
  return betaChannel ? MARKET_URL_BETA : MARKET_URL;
}

function thisBuildIsBeta(): boolean {
  const g = globalThis as { __INITIAL_STATE__?: { betaChannel?: unknown } };
  return g.__INITIAL_STATE__?.betaChannel === true;
}

export const WEB_EMBED_URLS = {
  /** 위드마켓 (WITStore / Goods) — dev.witmarket.net on the beta channel (marketUrlFor). */
  market: marketUrlFor(thisBuildIsBeta()),
  // market: 'https://insarang.kr/',               // payment없는 곳

  /**
   * 기부 — WIT Global donation web app (fullscreen webview).
   * Prefer donationUrl(kioskId) so the right `kiosk` query is chosen per machine;
   * this value is the W003 (남인사마당) default.
   *
   * `kiosk=N` marks the page as embedded (enabling the console-message host
   * bridge — see DonationWebScreen) and selects the donation app's per-site
   * config. It sits after the `#` because the app uses a HashRouter — a
   * pre-hash query string is invisible to its useSearchParams.
   */
  donation: 'https://witglobaldonation.vercel.app/#/?kiosk=1',

  /**
   * 탐나오 — 제주's public tourism platform (제주공공플랫폼), the 탐나오 home tile
   * on W008. Jeju-only: no other location has this screen.
   *
   * Since 6493:118287 that tile opens a TWO-TAB screen, so this is the FIRST tab
   * only; `jejuqrang` below is the second. It briefly held jejuqrang.com, before
   * the frame arrived showing both sites side by side.
   */
  tamnao: 'https://www.tamnao.com/mw/?partner=kiosk',

  /**
   * 제주큐랑 — the 제주관광협회's QR travel-info site, second tab of that screen.
   * Mobile-first (its content column caps at 768px), so on the 1820px panel it
   * paints a centred ribbon; the frame draws it that way too.
   */
  jejuqrang: 'https://jejuqrang.com/',

  /** 인사동 이벤트 — event listing */
  events: 'https://withevent.kr/kiosk/events?region=jongno&category=ALL&page=1',
  // events (오색시장): 'https://withevent.kr/kiosk/events?region=Osansi'
  // events (화성휴게소): 'https://withevent.kr/kiosk/events?region=hwaseong&category=ALL&page=1'

  /** TAX FREE — LinkTaxFree automated refund terminal (production).
   *  Prefer taxfreeUrl(kioskId) so the right variant is chosen per kiosk; this
   *  value is the payment-terminal (TL3800) variant. */
  taxfree: 'https://wit.linktaxfree.com/?sign=7730a1b2-a16a-4801-96ea-8cba5f866c73&scanner=true',

  /** TAX FREE for kiosks WITHOUT the TL3800 payment terminal. Independently
   *  editable from `taxfree` — identical today, may diverge later. */
  taxfreeNoPayment: 'https://wit.linktaxfree.com/?sign=7730a1b2-a16a-4801-96ea-8cba5f866c73&scanner=true',
} as const;

/**
 * Resolve the TAX-FREE webview URL for a kiosk. Kiosks WITH the TL3800 payment
 * terminal (hasCardTerminal — W003/W004/W005) use `taxfree`; kiosks WITHOUT it
 * (W001/W002) use `taxfreeNoPayment`.
 */
export function taxfreeUrl(kioskId: string): string {
  return getKioskLocation(kioskId).hasCardTerminal
    ? WEB_EMBED_URLS.taxfree
    : WEB_EMBED_URLS.taxfreeNoPayment;
}

/**
 * The public donation web app. Its mobile-certificate page (`#/mobile-certificate`)
 * is what the 기부증서 QR opens on a phone — also from the in-app donation screens.
 */
export const DONATION_PUBLIC_APP_URL = 'https://witglobaldonation.vercel.app';

/**
 * Resolve the 기부 webview URL for a kiosk. The donation app's `kiosk` query
 * selects per-site config (campaigns / chrome), so each physical machine maps
 * to a fixed value:
 *   W003 → 1 · W004 → 4 · W005 → 5 · W008 → 8 · W009 → 9 · W011 → 10
 *   (the donation app's own site number for 유산본부 — not the kiosk id, which is 11 since V224)
 * Anything else (incl. W001/W002, which have no 기부 tile) resolves to 1.
 * 6 is the office rig WITH-I-001, not a 제주 venue.
 */
export function donationUrl(kioskId: string): string {
  const param =
    kioskId === 'W004' ? 4
    : kioskId === 'W005' ? 5
    : kioskId === 'W008' ? 8
    : kioskId === 'W009' ? 9
    : kioskId === 'W011' ? 10
    : 1;
  return `${DONATION_PUBLIC_APP_URL}/#/?kiosk=${param}`;
}

/** Body-only render area for embedded sites, in artboard px (2160×3840). */
export const WEB_EMBED_SIZE = { width: 1820, height: 2250 } as const;
