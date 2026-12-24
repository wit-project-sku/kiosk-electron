import type { Shop } from '@shared/types/shop';

/**
 * A shop's pin position, or null when the row cannot be placed.
 *
 * `latitude` / `longitude` are NOT on the `Shop` type, but the API sends them
 * (84 columns on `/api/shops`) and normalizeShop spreads the raw row, so they
 * reach the renderer untouched — the same read 제주 makes via `Partial<Attraction>`.
 *
 * ⚠ As of this writing every 인사동 row has them NULL (0 of 822 on kiosk 1),
 * while 제주 has 661 of 661 — VERIFIED against production, not inferred from the
 * type. The map is drawn either way: the tiles (Google, or OSM) are global, so it opens
 * on this kiosk's own coordinates and pans and zooms like 제주's. Only the PINS
 * wait on the data, and they appear with no code change once it lands.
 */
export const spotCoords = (s: Shop): { lat: number; lng: number } | null => {
  const { latitude, longitude } = s as Shop & { latitude?: unknown; longitude?: unknown };
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return null;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude === 0 && longitude === 0) return null;
  return { lat: latitude, lng: longitude };
};
