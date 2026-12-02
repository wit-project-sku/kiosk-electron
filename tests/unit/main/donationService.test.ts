import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

const {
  DonationService,
  isAllowedDonationGetPath,
  DONATION_REQUEST_TIMEOUT_MS,
  DONATION_PHOTO_MAX_BYTES,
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

    expect(res).toEqual({ campaignName: '덕성여고', amount: 5000 });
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

    expect(res).toBeNull();
    expect((firstCall(fetch)[1].body as FormData).has('photo')).toBe(false);
  });

  it('treats an already-saved answer as done (the web app did the same)', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(envelope({ success: false, message: '이미 저장된 기부입니다' }, 409)),
    );

    await expect(new DonationService().submit({ data })).resolves.toBeNull();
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
  ])('submit resolves to null on %s', async (_name, make) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(make()));

    await expect(
      new DonationService().submit({ data: { merchantUid: 'M-1' } }),
    ).resolves.toBeNull();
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
