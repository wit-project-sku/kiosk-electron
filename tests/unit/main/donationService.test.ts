import { mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FailedRequestService } from '@main/services/FailedRequestService';

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

const {
  DonationService,
  isAllowedDonationGetPath,
  DONATION_REQUEST_TIMEOUT_MS,
  DONATION_PHOTO_MAX_BYTES,
  DONATION_SUBMIT_REQUEST_TYPE,
} = await import('@main/services/DonationService');
const { witteriaApiBase } = await import('@main/core/apiBase');

const envelope = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
/** The first fetch call — url and init. */
const firstCall = (fetch: ReturnType<typeof vi.fn>): [string, RequestInit] =>
  fetch.mock.calls[0] as [string, RequestInit];
const ok = (data: unknown) => envelope({ success: true, code: 200, message: 'OK', data });

afterEach(() => vi.unstubAllGlobals());

describe('isAllowedDonationGetPath', () => {
  it.each([
    '/api/donations/campaigns',
    '/api/donations/campaigns/12',
    '/api/donations/schools',
    '/api/donations/schools/329',
    '/api/donations/payment/history',
    '/api/outfits',
  ])('allows %s', (path) => expect(isAllowedDonationGetPath(path)).toBe(true));

  it.each([
    '/api/donations/../admin',
    '/api/donations//campaigns',
    '/api/donations/campaigns?x=1',
    '/api/donations/campaigns/abc',
    '/api/kiosks/1',
    '/api/admin/donations/campaigns',
    'api/donations/campaigns',
    '/api/donations/%2e%2e/admin',
    '/API/donations/campaigns',
    '/api/donations/campaigns/',
    '/api/donations/campaigns#x',
    '/api/donations/campaigns\n',
    '/api/donations\\campaigns',
    '',
  ])('refuses %s', (path) => expect(isAllowedDonationGetPath(path)).toBe(false));
});

describe('DonationService.get', () => {
  it('calls the witteria API with the query and returns the unwrapped data', async () => {
    const fetch = vi.fn().mockResolvedValue(ok({ content: [{ id: 1 }] }));
    vi.stubGlobal('fetch', fetch);

    const data = await new DonationService().get('/api/donations/campaigns', { page: 0, size: 10 });

    expect(data).toEqual({ content: [{ id: 1 }] });
    expect(firstCall(fetch)[0]).toBe(`${witteriaApiBase()}/api/donations/campaigns?page=0&size=10`);
  });

  it('drops empty query values the way the donation web app did', async () => {
    const fetch = vi.fn().mockResolvedValue(ok([]));
    vi.stubGlobal('fetch', fetch);

    await new DonationService().get('/api/donations/schools', { region: 'SEOUL', keyword: '' });

    expect(firstCall(fetch)[0]).toBe(`${witteriaApiBase()}/api/donations/schools?region=SEOUL`);
  });

  it('throws the server message on success:false', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(envelope({ success: false, code: 404, message: '캠페인이 없습니다' })),
    );

    await expect(new DonationService().get('/api/donations/campaigns/9')).rejects.toThrow(
      '캠페인이 없습니다',
    );
  });

  it('throws the server message on HTTP 500', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(envelope({ success: false, message: '서버 오류' }, 500)),
    );

    await expect(new DonationService().get('/api/donations/campaigns')).rejects.toThrow(
      '서버 오류',
    );
  });

  it('throws on a non-JSON error page without hiding the status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>bad gateway</html>', { status: 502 })),
    );

    await expect(new DonationService().get('/api/donations/campaigns')).rejects.toThrow('502');
  });

  it('refuses a path outside the allow list before any network call', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    await expect(new DonationService().get('/api/kiosks/1')).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('gives up after the request timeout', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok([])));

    await new DonationService().get('/api/outfits');

    expect(timeout).toHaveBeenCalledWith(DONATION_REQUEST_TIMEOUT_MS);
    expect(DONATION_REQUEST_TIMEOUT_MS).toBe(15_000);
    timeout.mockRestore();
  });
});

describe('DonationService.submit', () => {
  const data = { merchantUid: 'M-1', donatorName: '익명', graduationYear: 2020 };

  it('posts multipart data (JSON part) and photo to /api/donations/details', async () => {
    const fetch = vi.fn().mockResolvedValue(ok({ campaignName: '덕성여고', amount: 5000 }));
    vi.stubGlobal('fetch', fetch);

    const res = await new DonationService().submit({
      data,
      photo: { bytes: new Uint8Array([0xff, 0xd8, 0xff]), mime: 'image/jpeg' },
    });

    expect(res).toEqual({ status: 'saved', record: { campaignName: '덕성여고', amount: 5000 } });
    const [url, init] = firstCall(fetch);
    expect(url).toBe(`${witteriaApiBase()}/api/donations/details`);
    expect(init.method).toBe('POST');
    const form = init.body as FormData;
    const part = form.get('data') as Blob;
    expect(part.type).toBe('application/json');
    expect(JSON.parse(await part.text())).toEqual(data);
    const photo = form.get('photo') as unknown as File;
    expect(photo.name).toBe('photo.jpg');
    expect(new Uint8Array(await photo.arrayBuffer())).toEqual(new Uint8Array([0xff, 0xd8, 0xff]));
  });

  it('leaves out the photo part when there is no photo', async () => {
    const fetch = vi.fn().mockResolvedValue(ok(null));
    vi.stubGlobal('fetch', fetch);

    const res = await new DonationService().submit({ data });

    expect(res).toEqual({ status: 'saved', record: null });
    expect((firstCall(fetch)[1].body as FormData).has('photo')).toBe(false);
  });

  it('treats an already-saved answer as done (the web app did the same)', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(envelope({ success: false, message: '이미 저장된 기부입니다' }, 409)),
    );

    await expect(new DonationService().submit({ data })).resolves.toEqual({ status: 'already' });
  });

  it('throws other failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(envelope({ success: false, message: '결제 정보가 없습니다' }, 400)),
    );

    await expect(new DonationService().submit({ data })).rejects.toThrow('결제 정보가 없습니다');
  });
});

describe('DonationService answers without a body', () => {
  it.each([
    ['JSON null', () => new Response('null', { status: 200 })],
    ['204 No Content', () => new Response(null, { status: 204 })],
  ])('submit resolves to a saved null record on %s', async (_name, make) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(make()));

    await expect(new DonationService().submit({ data: { merchantUid: 'M-1' } })).resolves.toEqual({
      status: 'saved',
      record: null,
    });
  });
});

describe('DonationService photo size', () => {
  it('refuses a photo over the server limit before any network call', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const bytes = new Uint8Array(DONATION_PHOTO_MAX_BYTES + 1);

    await expect(new DonationService().uploadPhoto({ bytes, mime: 'image/jpeg' })).rejects.toThrow(
      'too large',
    );
    await expect(
      new DonationService().submit({ data: {}, photo: { bytes, mime: 'image/jpeg' } }),
    ).rejects.toThrow('too large');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('DonationService.uploadPhoto', () => {
  it('posts the image as the `images` part and returns an absolute URL', async () => {
    const fetch = vi.fn().mockResolvedValue(ok({ imageUrl: '/photo-booth/abc.webp' }));
    vi.stubGlobal('fetch', fetch);

    const url = await new DonationService().uploadPhoto({
      bytes: new Uint8Array([1, 2]),
      mime: 'image/jpeg',
    });

    expect(url).toBe(`${witteriaApiBase()}/photo-booth/abc.webp`);
    const [reqUrl, init] = firstCall(fetch);
    expect(reqUrl).toBe(`${witteriaApiBase()}/api/photo-booth`);
    expect(((init.body as FormData).get('images') as unknown as File).name).toBe('photo.jpg');
  });

  it('keeps an absolute URL as it is', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(ok({ imageUrl: 'https://cdn.example/x.webp' })),
    );

    await expect(
      new DonationService().uploadPhoto({ bytes: new Uint8Array([1]), mime: 'image/jpeg' }),
    ).resolves.toBe('https://cdn.example/x.webp');
  });

  it('throws when the answer has no imageUrl', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({})));

    await expect(
      new DonationService().uploadPhoto({ bytes: new Uint8Array([1]), mime: 'image/jpeg' }),
    ).rejects.toThrow('imageUrl');
  });
});

/** In-memory stand-in for FailedRequestService (same request_id upsert rule). */
function fakeFailedRequests() {
  type Row = {
    id: number;
    requestId: string;
    type: string;
    payload: Record<string, unknown>;
    error: string | null;
    retryCount: number;
  };
  const rows: Row[] = [];
  let next = 1;
  return {
    rows,
    record(
      type: string,
      payload: Record<string, unknown>,
      error: string | null,
      requestId?: string,
    ) {
      const found = rows.find((r) => r.requestId === requestId);
      if (found) {
        found.error = error;
        found.retryCount += 1;
        return found;
      }
      const row = {
        id: next++,
        requestId: requestId ?? `r${next}`,
        type,
        payload,
        error,
        retryCount: 0,
      };
      rows.push(row);
      return row;
    },
    listByType: (type: string, limit: number) =>
      rows.filter((r) => r.type === type).slice(0, limit),
    markRetried(id: number, error: string | null) {
      const r = rows.find((x) => x.id === id)!;
      r.retryCount += 1;
      r.error = error;
    },
    resolve(id: number) {
      rows.splice(
        rows.findIndex((x) => x.id === id),
        1,
      );
    },
  };
}

describe('DonationService keeps a save the server never got (night sync re-sends it)', () => {
  let dir: string;
  let failed: ReturnType<typeof fakeFailedRequests>;
  const make = () =>
    new DonationService({
      failedRequests: failed as unknown as FailedRequestService,
      pendingDir: () => dir,
    });
  const data = { merchantUid: 'M-7', donatorName: '익명' };
  const photo = { bytes: new Uint8Array([0xff, 0xd8, 0x01]), mime: 'image/jpeg' };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'donation-pending-'));
    failed = fakeFailedRequests();
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it.each([
    ['a network error', () => Promise.reject(new TypeError('fetch failed'))],
    ['a timeout', () => Promise.reject(new DOMException('timed out', 'TimeoutError'))],
    ['HTTP 503', () => Promise.resolve(envelope({ success: false, message: '점검 중' }, 503))],
    ['a proxy error page', () => Promise.resolve(new Response('<html>', { status: 502 }))],
  ])('queues it on %s, with the photo on disk', async (_name, answer) => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(answer));

    await expect(make().submit({ data, photo })).resolves.toEqual({ status: 'queued' });

    expect(failed.rows).toHaveLength(1);
    const row = failed.rows[0]!;
    expect(row.type).toBe(DONATION_SUBMIT_REQUEST_TYPE);
    expect(row.requestId).toBe('donation:M-7');
    expect(row.payload['data']).toEqual(data);
    const photoPath = row.payload['photoPath'] as string;
    expect(photoPath.startsWith(dir)).toBe(true);
    expect(new Uint8Array(readFileSync(photoPath))).toEqual(photo.bytes);
  });

  it('keeps one row per payment when the same save fails twice', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await make().submit({ data });
    await make().submit({ data });

    expect(failed.rows).toHaveLength(1);
    expect(failed.rows[0]!.retryCount).toBe(1);
  });

  it('does not queue a save the server refused (4xx) — the screen gets the error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(envelope({ success: false, message: '결제 정보가 없습니다' }, 400)),
    );

    await expect(make().submit({ data })).rejects.toThrow('결제 정보가 없습니다');
    expect(failed.rows).toHaveLength(0);
  });

  it('throws as before when no queue is wired', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(new DonationService().submit({ data })).rejects.toThrow('fetch failed');
  });

  it('re-sends at night with the kept photo, then forgets it and deletes the file', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await make().submit({ data, photo });
    const photoPath = failed.rows[0]!.payload['photoPath'] as string;

    const fetch = vi.fn().mockResolvedValue(ok({ id: 1 }));
    vi.stubGlobal('fetch', fetch);
    await make().retryPendingSubmits();

    expect(failed.rows).toHaveLength(0);
    expect(existsSync(photoPath)).toBe(false);
    const form = firstCall(fetch)[1].body as FormData;
    expect(JSON.parse(await (form.get('data') as Blob).text())).toEqual(data);
    const sent = form.get('photo') as unknown as File;
    expect(new Uint8Array(await sent.arrayBuffer())).toEqual(photo.bytes);
  });

  it('treats an already-saved answer at night as done', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await make().submit({ data });

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(envelope({ success: false, message: '이미 저장된 기부입니다' }, 409)),
    );
    await make().retryPendingSubmits();

    expect(failed.rows).toHaveLength(0);
  });

  it.each([
    ['still unreachable', () => Promise.reject(new TypeError('fetch failed')), 'fetch failed'],
    [
      'refused',
      () => Promise.resolve(envelope({ success: false, message: '결제 정보가 없습니다' }, 400)),
      '결제 정보가 없습니다',
    ],
  ])('keeps it for the next night when %s', async (_name, answer, message) => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await make().submit({ data, photo });
    const photoPath = failed.rows[0]!.payload['photoPath'] as string;

    vi.stubGlobal('fetch', vi.fn().mockImplementation(answer));
    await expect(make().retryPendingSubmits()).resolves.toBeUndefined();

    expect(failed.rows).toHaveLength(1);
    expect(failed.rows[0]!.error).toBe(message);
    expect(existsSync(photoPath)).toBe(true);
  });

  it('re-sends without the photo when the file is gone', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await make().submit({ data, photo });
    rmSync(failed.rows[0]!.payload['photoPath'] as string);

    const fetch = vi.fn().mockResolvedValue(ok(null));
    vi.stubGlobal('fetch', fetch);
    await make().retryPendingSubmits();

    expect(failed.rows).toHaveLength(0);
    expect((firstCall(fetch)[1].body as FormData).has('photo')).toBe(false);
  });
});
