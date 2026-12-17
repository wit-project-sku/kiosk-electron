import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

import { MapTilesService, googleLanguage } from '@main/services/MapTilesService';

const twoWeeks = (): string => String(Math.floor(Date.now() / 1000) + 14 * 24 * 3600);

function okResponse(session: string): Response {
  return new Response(JSON.stringify({ session, expiry: twoWeeks() }), { status: 200 });
}

describe('MapTilesService', () => {
  const original = process.env['GOOGLE_MAPS_API_KEY'];
  beforeEach(() => {
    process.env['GOOGLE_MAPS_API_KEY'] = 'test-key';
  });
  afterEach(() => {
    if (original === undefined) delete process.env['GOOGLE_MAPS_API_KEY'];
    else process.env['GOOGLE_MAPS_API_KEY'] = original;
  });

  it('returns null without a key and never calls Google', async () => {
    delete process.env['GOOGLE_MAPS_API_KEY'];
    const fetchMock = vi.fn();
    const service = new MapTilesService(fetchMock as unknown as typeof fetch);
    expect(await service.getSession('ko')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates one roadmap session per language and caches it', async () => {
    const fetchMock = vi.fn(async () => okResponse('tok-ko'));
    const service = new MapTilesService(fetchMock as unknown as typeof fetch);

    const a = await service.getSession('ko');
    const b = await service.getSession('ko');
    expect(a?.session).toBe('tok-ko');
    expect(a?.key).toBe('test-key');
    expect(b).toBe(a);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://tile.googleapis.com/v1/createSession?key=test-key');
    expect(JSON.parse(init.body as string)).toEqual({ mapType: 'roadmap', language: 'ko-KR', region: 'KR' });

    await service.getSession('en');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shares one request between concurrent callers', async () => {
    const fetchMock = vi.fn(async () => okResponse('tok'));
    const service = new MapTilesService(fetchMock as unknown as typeof fetch);
    await Promise.all([service.getSession('ja'), service.getSession('ja')]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null when Google refuses, and backs off instead of retrying at once', async () => {
    const fetchMock = vi.fn(async () => new Response('API not enabled', { status: 403 }));
    const service = new MapTilesService(fetchMock as unknown as typeof fetch);
    expect(await service.getSession('ko')).toBeNull();
    expect(await service.getSession('ko')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null when the network is down', async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    const service = new MapTilesService(fetchMock as unknown as typeof fetch);
    expect(await service.getSession('ko')).toBeNull();
  });

  it('fetches the copyright line once per language and nearby view', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.includes('/viewport?')
        ? new Response(JSON.stringify({ copyright: '지도 데이터 ©2026 TMap Mobility' }), { status: 200 })
        : okResponse('tok'),
    );
    const service = new MapTilesService(fetchMock as unknown as typeof fetch);
    const insadong = { zoom: 16, north: 37.576, south: 37.572, east: 126.988, west: 126.982 };

    expect(await service.getCopyright('ko', insadong)).toBe('지도 데이터 ©2026 TMap Mobility');
    // A small pan in the same area reuses it.
    expect(await service.getCopyright('ko', { ...insadong, east: 126.99, west: 126.984 })).toBe(
      '지도 데이터 ©2026 TMap Mobility',
    );
    const viewportCalls = (): string[] =>
      fetchMock.mock.calls.map((c) => String(c[0])).filter((u) => u.includes('/viewport?'));
    expect(viewportCalls()).toHaveLength(1);
    expect(viewportCalls()[0]).toContain('zoom=16');
    expect(viewportCalls()[0]).toContain('session=tok');
  });

  it('has no copyright line without a key', async () => {
    delete process.env['GOOGLE_MAPS_API_KEY'];
    const service = new MapTilesService(vi.fn() as unknown as typeof fetch);
    expect(await service.getCopyright('ko', { zoom: 10, north: 1, south: 0, east: 1, west: 0 })).toBeNull();
  });

  it('maps kiosk languages to Google language tags', () => {
    expect(googleLanguage('zh_tw')).toBe('zh-TW');
    expect(googleLanguage('zh')).toBe('zh-CN');
    expect(googleLanguage('en')).toBe('en-US');
  });
});
