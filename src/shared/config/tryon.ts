/** 제주 실시간 가상 피팅 (lab only): the numbers both processes must agree on. */

/**
 * Live seconds per start. TryItOn bills 1 credit per 5 s, so 30 s is 6 credits.
 * Sent to the API as the session's own limit too, so a kiosk that crashes
 * mid-stream cannot spend more than this. The API accepts 10 to 180.
 */
export const TRYON_LIVE_SECONDS = 30;

/** 3 · 2 · 1 before the photo. */
export const TRYON_COUNTDOWN_SECONDS = 3;

/** End the live stream after this long with nobody in front of the camera. */
export const TRYON_NOBODY_MS = 6_000;

/**
 * The outfits offered, by AR outfit code (the CMS catalogue supplies the picture
 * and the name). Whole outfits on a clean cut-out only: sets with loose props
 * (the 해녀 set's basket and hook) confuse the try-on.
 */
export const TRYON_OUTFIT_CODES = ['1.5', '1.11', '10.6-F', '3.7', '3.1', '10.6-M'] as const;

/**
 * Hosts `tryiton-live` 0.8 needs, from TryItOn's live quickstart ("Content
 * security policy"). Only the customer display of a lab build allows them.
 */
export const TRYON_CSP = {
  script: 'https://tryiton.now https://api.ikawn.com',
  connect:
    'https://tryiton.now https://*.aliyuncs.com wss://*.aliyuncs.com https://*.alicdn.com ' +
    'https://*.alivecdn.com https://time.akamai.com https://api.ikawn.com ' +
    'https://*.livekit.cloud wss://*.livekit.cloud',
} as const;
