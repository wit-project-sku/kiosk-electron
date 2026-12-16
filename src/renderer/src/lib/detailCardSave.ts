/**
 * Build the direction-fe save URL from the kiosk detail view.
 *
 * Sparse QR (screen key first — direction-fe hosts multiple kiosk pages):
 *   https://host/?shopdirection&id={shopId}&lang=ko
 *   (+ optional from / s / f / fl — route numbers come from shop-route API on phone)
 *
 * Phone loads photos from GET /api/shops/{id}, and route from
 * GET /api/shop-route?id=&kioskId=. Korean text must not go in the QR.
 */
import type { ShopIndoorRoute, ShopRoute } from '@shared/types/shop';
import type { Lang } from '@renderer/lib/i18n';

export interface DetailCardSaveInput {
  lang: Lang;
  from: string;
  shopId: number;
  showShuttle?: boolean;
  showFerry?: boolean;
  ferryModeLabel?: string;
  /** Kept for call-site compatibility; not encoded into the QR (API supplies route). */
  route?: ShopRoute | null;
  /**
   * 롯데 건물 안 길안내 — carried in the QR (2026-12-16): the phone's `/api/shops/{id}` has no
   * `route`, so the page reads the way from here and the plans from the public floor-guide (`k`).
   */
  indoor?: ShopIndoorRoute | null;
  /** The kiosk's number (W013 → 13) — the phone's floor-guide `kioskId` and 출발지 name. */
  kioskNo?: number;
}

/** A plan point as `x,y` with 4 decimals (~0.1 px on a 1000 px plan). */
const point = (p: { x: number; y: number } | null | undefined): string | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? `${+p.x.toFixed(4)},${+p.y.toFixed(4)}` : null;

/**
 * The indoor way as query params (ASCII only):
 *   k  kiosk number · ib building · if / it from / to floor · iv WALK|ESCALATOR|ELEVATOR
 *   fv / tv boarding / getting-off point `x,y` (left out when null) · ic arrival cell id (left out when null)
 */
function setIndoor(q: URLSearchParams, indoor: ShopIndoorRoute, kioskNo: number | undefined): void {
  if (!indoor.fromFloor || !indoor.toFloor) return;
  if (kioskNo != null && Number.isFinite(kioskNo)) q.set('k', String(kioskNo));
  q.set('ib', indoor.building);
  q.set('if', indoor.fromFloor);
  q.set('it', indoor.toFloor);
  q.set('iv', indoor.via);
  const fv = point(indoor.fromVia);
  const tv = point(indoor.toVia);
  if (fv) q.set('fv', fv);
  if (tv) q.set('tv', tv);
  if (indoor.cellId) q.set('ic', indoor.cellId);
}

/**
 * Must be a static `import.meta.env.VITE_*` read — Vite only inlines those.
 * Bracket access is left as `undefined` in the packaged renderer, so a
 * localhost fallback made every Windows QR point at this machine.
 * Same production default as `aiCourseSave`.
 */
const DETAIL_SAVE_ORIGIN_ENV = import.meta.env.VITE_DETAIL_SAVE_ORIGIN;
export const DETAIL_SAVE_ORIGIN =
  (typeof DETAIL_SAVE_ORIGIN_ENV === 'string' && DETAIL_SAVE_ORIGIN_ENV.trim()) ||
  'https://direction-fe.vercel.app';

/** Short query-only URL — no hash, no Korean text, no route payload. */
export function buildDetailCardSaveUrlForQr(
  input: DetailCardSaveInput,
  origin = DETAIL_SAVE_ORIGIN,
): string | null {
  if (!Number.isFinite(input.shopId)) return null;

  const root = origin.replace(/\/+$/, '');
  const q = new URLSearchParams({
    id: String(input.shopId),
    lang: input.lang,
  });

  // Default entry is eat — omit to keep the QR sparse.
  const from = (input.from || 'eat').trim();
  if (from && from !== 'eat') q.set('from', from);

  if (input.showShuttle) q.set('s', '1');
  if (input.showFerry) {
    q.set('f', '1');
    if (input.ferryModeLabel) q.set('fl', String(input.ferryModeLabel).slice(0, 20));
  }
  if (input.indoor) setIndoor(q, input.indoor, input.kioskNo);

  return `${root}/?shopdirection&${q.toString()}`;
}
