import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), debug: vi.fn(), error: vi.fn() }),
}));

import { FootfallUploader, resolveUploadSchedule } from '@main/services/footfall/FootfallUploader';
import { msUntilNextMinuteOfHour } from '@main/services/footfall/time';
import type { FootfallBucket } from '@shared/types/footfall';
import type { FootfallRepository } from '@main/database/repositories/FootfallRepository';
import type { KioskService } from '@main/services/KioskService';
import type { FootfallService } from '@main/services/footfall/FootfallService';

const bucket: FootfallBucket = {
  kioskId: 'W008',
  bucketStart: '2026-12-11T14:00:00+09:00',
  localDate: '2026-12-11',
  hour: 14,
  inCount: 37,
  outCount: 34,
  totalCount: 71,
  activeSeconds: 3700,
};

function setup() {
  let pending = [bucket];
  const repo = {
    countPending: () => pending.length,
    listPending: () => pending,
    updatedAtFor: () => '2026-12-11T05:10:00.000Z',
    markSynced: vi.fn(() => {
      pending = [];
    }),
    pruneSyncedBefore: () => 0,
  } as unknown as FootfallRepository;
  const kiosk = {
    identityCode: () => 'W008',
    identityNum: () => 8,
    getConfig: () => ({ kioskId: 'W008' }),
  } as unknown as KioskService;
  const service = { flush: vi.fn(), recordUpload: vi.fn() } as unknown as FootfallService;
  const uploader = new FootfallUploader(repo, kiosk, service);
  const run = () => (uploader as unknown as { run(t: string): Promise<void> }).run('test');
  return { repo, run };
}

beforeEach(() => {
  process.env['WITTERIA_API_BASE'] = 'https://api.example.test/';
  delete process.env['FOOTFALL_API_URL'];
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env['WITTERIA_API_BASE'];
});

describe('footfall upload', () => {
  it('posts hourly buckets to /api/stats/footfall and marks them synced on 2xx', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ success: true, code: 200, data: { saved: 1, skipped: 0 } }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { repo, run } = setup();

    await run();

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example.test/api/stats/footfall');
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({
      kioskId: 'W008',
      kioskNum: 8,
      buckets: [
        {
          bucketStart: '2026-12-11T14:00:00+09:00',
          in: 37,
          out: 34,
          total: 71,
          activeSeconds: 3600,
        },
      ],
    });
    expect(repo.markSynced).toHaveBeenCalledTimes(1);
  });

  it.each([503, 404, 400])('keeps rows pending and does not retry on %i', async (status) => {
    const fetchMock = vi.fn(async () => Response.json({ success: false, code: status }, { status }));
    vi.stubGlobal('fetch', fetchMock);
    const { repo, run } = setup();

    await run();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(repo.markSynced).not.toHaveBeenCalled();
  });

  it('sends nothing when FOOTFALL_API_URL=off', async () => {
    process.env['FOOTFALL_API_URL'] = 'off';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { repo, run } = setup();

    await run();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(repo.markSynced).not.toHaveBeenCalled();
  });
});

describe('upload schedule', () => {
  it('beta uploads hourly, production nightly', () => {
    expect(resolveUploadSchedule(undefined, true)).toBe('hourly');
    expect(resolveUploadSchedule(undefined, false)).toBe('nightly');
  });

  it('FOOTFALL_UPLOAD_SCHEDULE overrides either way; junk is ignored', () => {
    expect(resolveUploadSchedule('nightly', true)).toBe('nightly');
    expect(resolveUploadSchedule(' HOURLY ', false)).toBe('hourly');
    expect(resolveUploadSchedule('every-minute', false)).toBe('nightly');
  });

  it('hourly runs land at :05 of the next due hour', () => {
    const at = (h: number, m: number) => new Date(2026, 11, 15, h, m, 0, 0);
    expect(msUntilNextMinuteOfHour(5, at(14, 0))).toBe(5 * 60_000);
    expect(msUntilNextMinuteOfHour(5, at(14, 5))).toBe(60 * 60_000);
    expect(msUntilNextMinuteOfHour(5, at(23, 30))).toBe(35 * 60_000); // across midnight
  });
});
