import { useCallback, useEffect, useState } from 'react';
import type { Lang } from '@renderer/lib/i18n';
import type { MapTileSession, MapViewport } from '@shared/types/mapTiles';

/** Where the slippy maps (JejuSpotMap, EventDetailScreen) get their tiles. */
export interface MapTileSource {
  provider: 'google' | 'osm';
  /** URL of the 256px tile z/x/y (Web Mercator, same scheme for both providers). */
  url: (z: number, x: number, y: number) => string;
}

export const OSM_TILES: MapTileSource = {
  provider: 'osm',
  url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
};

function google(s: MapTileSession): MapTileSource {
  const query = `session=${encodeURIComponent(s.session)}&key=${encodeURIComponent(s.key)}`;
  return {
    provider: 'google',
    url: (z, x, y) => `https://tile.googleapis.com/v1/2dtiles/${z}/${x}/${y}?${query}`,
  };
}

/** Resolved sources per language, so reopening a map draws at once. */
const resolved = new Map<Lang, { source: MapTileSource; expiresAt: number }>();

/* ── Falling back to OpenStreetMap ────────────────────────────────────────
   When Google stops serving — the daily quota cap in Google Cloud is reached,
   the key is revoked, billing lapses — every tile <img> errors. An <img> can't
   see the HTTP status, so the signal is volume: FAIL_LIMIT Google tile errors
   inside FAIL_WINDOW_MS (one screen loads ~20 tiles, so a dead Google trips it
   at once, while one dropped tile on a flaky network does not). Then every map
   switches to OSM for FALLBACK_MS and tries Google again after that. */
const FAIL_LIMIT = 3;
const FAIL_WINDOW_MS = 10_000;
export const FALLBACK_MS = 30 * 60 * 1000;

let recentFailures: number[] = [];
let googleOffUntil = 0;
const fallbackListeners = new Set<() => void>();

/** True while Google tiles are switched off after repeated failures. */
export function googleTilesOff(now = Date.now()): boolean {
  return now < googleOffUntil;
}

/** Record one failed Google tile; returns true when this failure switched maps to OSM. */
export function reportGoogleTileError(now = Date.now()): boolean {
  if (googleTilesOff(now)) return false;
  recentFailures = recentFailures.filter((t) => now - t < FAIL_WINDOW_MS);
  recentFailures.push(now);
  if (recentFailures.length < FAIL_LIMIT) return false;
  recentFailures = [];
  googleOffUntil = now + FALLBACK_MS;
  console.warn('[map] Google tiles failing; using OpenStreetMap for 30 min');
  for (const notify of fallbackListeners) notify();
  return true;
}

/** Test hook: forget failures and the fallback window. */
export function resetGoogleTileFailures(): void {
  recentFailures = [];
  googleOffUntil = 0;
}

export interface MapTiles {
  /** `null` while the first lookup is in flight (draw no tiles rather than flash OSM). */
  source: MapTileSource | null;
  /** Wire to every tile <img onError>. */
  onTileError: () => void;
}

/**
 * Google Map Tiles when the kiosk has `GOOGLE_MAPS_API_KEY` (session made in
 * main, see MapTilesService), OpenStreetMap otherwise or while Google is
 * failing (see FAIL_LIMIT above).
 */
export function useMapTileSource(lang: Lang): MapTiles {
  const pickFresh = (): MapTileSource | null => {
    const hit = resolved.get(lang);
    if (!hit || hit.expiresAt <= Date.now()) return null;
    return hit.source.provider === 'google' && googleTilesOff() ? OSM_TILES : hit.source;
  };
  const [source, setSource] = useState<MapTileSource | null>(pickFresh);

  useEffect(() => {
    const onFallback = (): void => setSource(OSM_TILES);
    fallbackListeners.add(onFallback);
    return () => {
      fallbackListeners.delete(onFallback);
    };
  }, []);

  useEffect(() => {
    if (googleTilesOff()) {
      setSource(OSM_TILES);
      return;
    }
    const hit = resolved.get(lang);
    if (hit && hit.expiresAt > Date.now()) {
      setSource(hit.source);
      return;
    }
    let alive = true;
    const api = window.api?.mapTiles;
    if (!api) {
      setSource(OSM_TILES); // browser harness without the bridge
      return;
    }
    void api
      .session(lang)
      .then((r) => {
        const session = r.ok ? r.value : null;
        const next = session ? google(session) : OSM_TILES;
        // OSM never expires; re-ask main after a few minutes in case the key or network comes back.
        const expiresAt = session ? session.expiresAt - 60 * 60 * 1000 : Date.now() + 5 * 60 * 1000;
        resolved.set(lang, { source: next, expiresAt });
        if (alive) setSource(googleTilesOff() ? OSM_TILES : next);
      })
      .catch(() => {
        if (alive) setSource(OSM_TILES);
      });
    return () => {
      alive = false;
    };
  }, [lang]);

  const onTileError = useCallback(() => {
    if (source?.provider === 'google') reportGoogleTileError();
  }, [source]);

  return { source, onTileError };
}

/** Wait this long after the map stops moving before asking for the copyright line. */
const COPYRIGHT_SETTLE_MS = 800;

/**
 * Google's data-attribution line for the visible area (required next to its
 * tiles). Asked once the map has settled; main caches it by language and a
 * coarse view, so panning around one town costs nothing. Keeps the previous
 * line while a new one loads so the credit never blinks out.
 */
export function useMapCopyright(source: MapTileSource | null, lang: Lang, view: MapViewport): string | null {
  const [line, setLine] = useState<string | null>(null);
  const isGoogle = source?.provider === 'google';
  const { zoom, north, south, east, west } = view;

  useEffect(() => {
    if (!isGoogle) {
      setLine(null);
      return;
    }
    const api = window.api?.mapTiles;
    if (!api) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      void api
        .copyright(lang, { zoom, north, south, east, west })
        .then((r) => {
          if (alive && r.ok && r.value) setLine(r.value);
        })
        .catch(() => undefined);
    }, COPYRIGHT_SETTLE_MS);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [isGoogle, lang, zoom, north, south, east, west]);

  return isGoogle ? line : null;
}
