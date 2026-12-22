import { createLogger } from '@main/core/logger';
import type { SupportedLanguage } from '@shared/types/kiosk';
import type { MapTileSession, MapViewport } from '@shared/types/mapTiles';

const log = createLogger('map-tiles');

/**
 * Google Map Tiles API (2D roadmap) sessions for the hand-rolled slippy maps
 * (JejuSpotMap, EventDetailScreen).
 *
 * Why the main process: tiles are plain <img> loads, which the production CSP
 * allows from any https origin, but a session must first be created with a
 * POST to tile.googleapis.com — and the renderer's `connect-src` refuses that.
 *
 * Cost: a session lives ~2 weeks and is cached here per map language, so one
 * kiosk creates a handful a month. Billing is per TILE (free cap 100,000 a
 * month per billing account, shared by every kiosk using the key).
 *
 * The key comes from `GOOGLE_MAPS_API_KEY` in the .env. Unset → `null`, and the
 * maps fall back to OpenStreetMap, so a kiosk without the key behaves as before.
 */
export class MapTilesService {
  private readonly sessions = new Map<string, MapTileSession>();
  private readonly pending = new Map<string, Promise<MapTileSession | null>>();
  /** Copyright lines by language + coarse view (see {@link copyrightKey}). */
  private readonly copyrights = new Map<string, Promise<string | null>>();
  /** After a failed createSession, don't ask again until this time (epoch ms). */
  private retryAfter = 0;

  /** Renew a cached session this long before Google expires it. */
  private static readonly RENEW_MARGIN_MS = 24 * 60 * 60 * 1000;
  /** Back-off after Google refuses or the network is down. */
  private static readonly RETRY_MS = 5 * 60 * 1000;

  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async getSession(lang: SupportedLanguage): Promise<MapTileSession | null> {
    const key = process.env['GOOGLE_MAPS_API_KEY']?.trim();
    if (!key) return null;

    const language = googleLanguage(lang);
    const cached = this.sessions.get(language);
    if (cached && cached.key === key && cached.expiresAt - Date.now() > MapTilesService.RENEW_MARGIN_MS) {
      return cached;
    }
    if (Date.now() < this.retryAfter) return cached ?? null;

    let inFlight = this.pending.get(language);
    if (!inFlight) {
      inFlight = this.create(key, language).finally(() => this.pending.delete(language));
      this.pending.set(language, inFlight);
    }
    return (await inFlight) ?? cached ?? null;
  }

  /**
   * The data-attribution line Google requires next to its tiles (e.g.
   * "지도 데이터 ©2026 TMap Mobility"). It depends on the area, zoom and
   * language, but barely moves inside Korea, so it is cached per language and
   * a coarse view key: a kiosk asks Google only a handful of times a day.
   */
  async getCopyright(lang: SupportedLanguage, view: MapViewport): Promise<string | null> {
    const session = await this.getSession(lang);
    if (!session) return null;
    const cacheKey = copyrightKey(googleLanguage(lang), view);
    let line = this.copyrights.get(cacheKey);
    if (!line) {
      line = this.fetchCopyright(session, view);
      this.copyrights.set(cacheKey, line);
      // A failure is not cached: forget it so the next settle asks again.
      void line.then((v) => {
        if (v === null) this.copyrights.delete(cacheKey);
      });
    }
    return line;
  }

  private async fetchCopyright(s: MapTileSession, v: MapViewport): Promise<string | null> {
    const clampLat = (n: number): number => Math.max(-89.9, Math.min(89.9, n));
    const wrapLng = (n: number): number => ((((n + 180) % 360) + 360) % 360) - 180;
    const query = new URLSearchParams({
      session: s.session,
      key: s.key,
      zoom: String(Math.max(0, Math.round(v.zoom))),
      north: String(clampLat(v.north)),
      south: String(clampLat(v.south)),
      east: String(wrapLng(v.east)),
      west: String(wrapLng(v.west)),
    });
    try {
      const res = await this.fetchImpl(`https://tile.googleapis.com/tile/v1/viewport?${query.toString()}`);
      if (!res.ok) {
        log.warn('Google viewport info refused', { status: res.status });
        return null;
      }
      const body = (await res.json()) as { copyright?: string };
      return typeof body.copyright === 'string' ? body.copyright : null;
    } catch (error) {
      log.warn('Google viewport info failed', error);
      return null;
    }
  }

  private async create(key: string, language: string): Promise<MapTileSession | null> {
    try {
      const res = await this.fetchImpl(
        `https://tile.googleapis.com/v1/createSession?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mapType: 'roadmap', language, region: 'KR' }),
        },
      );
      if (!res.ok) {
        // The body names the cause (API not enabled, key restricted, billing off …).
        const detail = (await res.text().catch(() => '')).slice(0, 300);
        log.warn('Google createSession refused; maps stay on OpenStreetMap', { status: res.status, detail });
        this.retryAfter = Date.now() + MapTilesService.RETRY_MS;
        return null;
      }
      const body = (await res.json()) as { session?: string; expiry?: string };
      const expirySec = Number(body.expiry);
      if (!body.session || !Number.isFinite(expirySec)) {
        log.warn('Google createSession returned no session', { body });
        this.retryAfter = Date.now() + MapTilesService.RETRY_MS;
        return null;
      }
      const session: MapTileSession = { session: body.session, key, expiresAt: expirySec * 1000 };
      this.sessions.set(language, session);
      log.info('Google map tile session created', { language, expiresAt: new Date(session.expiresAt).toISOString() });
      return session;
    } catch (error) {
      log.warn('Google createSession failed; maps stay on OpenStreetMap', error);
      this.retryAfter = Date.now() + MapTilesService.RETRY_MS;
      return null;
    }
  }
}

/** Kiosk language → the IETF tag Google wants for map labels. */
export function googleLanguage(lang: SupportedLanguage): string {
  switch (lang) {
    case 'ko':
      return 'ko-KR';
    case 'ja':
      return 'ja-JP';
    case 'zh':
    case 'zh_cn':
      return 'zh-CN';
    case 'zh_tw':
      return 'zh-TW';
    case 'vi':
      return 'vi-VN';
    case 'th':
      return 'th-TH';
    case 'ru':
      return 'ru-RU';
    case 'id':
      return 'id-ID';
    case 'es':
      return 'es-ES';
    default:
      return 'en-US';
  }
}

/** Language + whole zoom + centre rounded to 0.5°: views that share a copyright line. */
export function copyrightKey(language: string, v: MapViewport): string {
  const lat = Math.round(((v.north + v.south) / 2) * 2) / 2;
  const lng = Math.round(((v.east + v.west) / 2) * 2) / 2;
  return `${language}|${Math.round(v.zoom)}|${lat}|${lng}`;
}
