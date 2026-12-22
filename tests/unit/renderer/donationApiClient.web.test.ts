import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiGet, toPage } from '@renderer/features/donation/api/client';
import { fetchCampaignById, fetchCampaignsPage } from '@renderer/features/donation/api/campaigns';
import { fetchSchoolsPage } from '@renderer/features/donation/api/schools';
import { submitDonation } from '@renderer/features/donation/api/submitDonation';
import {
  PAYMENT_CONNECTION_CODE,
  PAYMENT_TIMEOUT_CODE,
  processPayment,
} from '@renderer/features/donation/api/payments';
import { dataUrlToPhoto } from '@renderer/features/donation/utils/photoBlob';
import { toSchoolFullName } from '@renderer/features/donation/data/schoolCampaign';
import { buildMobileCertificateUrl } from '@renderer/features/donation/utils/mobileCertificateUrl';

/** Stub the preload bridge's `donations` API for one test. */
function stubDonations(api: Partial<Window['api']['donations']>) {
  vi.stubGlobal('window', { api: { donations: api } });
}

afterEach(() => vi.unstubAllGlobals());

const payRequest = {
  merchantUid: 'DONATION_20261203_1',
  campaignId: 3,
  totalAmount: 10_000,
  paymentMethod: 'CARD',
  type: 'NGO',
} as const;

describe('apiGet over IPC', () => {
  it('throws ApiError with the main-side message', async () => {
    stubDonations({ get: vi.fn().mockResolvedValue({ ok: false, error: { message: 'x' } }) });

    const call = apiGet('/api/donations/campaigns');
    await expect(call).rejects.toBeInstanceOf(ApiError);
    await expect(call).rejects.toThrow('x');
  });

  it('sends the path and query (booleans as strings, empty values dropped)', async () => {
    const get = vi.fn().mockResolvedValue({ ok: true, value: { id: 1 } });
    stubDonations({ get });

    await expect(
      apiGet('/api/donations/schools', { keyword: '', includeInactive: false, pageNum: 1 }),
    ).resolves.toEqual({ id: 1 });
    expect(get).toHaveBeenCalledWith({
      path: '/api/donations/schools',
      params: { includeInactive: 'false', pageNum: 1 },
    });
  });
});

describe('list answers are cleaned at the door', () => {
  it.each([
    ['content:null', { content: null }],
    ['a null page', null],
  ])('campaigns with %s become an empty list', async (_name, value) => {
    stubDonations({ get: vi.fn().mockResolvedValue({ ok: true, value }) });

    const page = await fetchCampaignsPage();
    expect(page.content).toEqual([]);
    expect(page.last).toBe(true);
  });

  it('schools with content:null become an empty list', async () => {
    stubDonations({ get: vi.fn().mockResolvedValue({ ok: true, value: { content: null } }) });

    await expect(fetchSchoolsPage()).resolves.toMatchObject({ content: [] });
  });

  it('drops null rows instead of failing the list', () => {
    expect(toPage({ content: [1, null, 2] as unknown as number[] }).content).toEqual([1, 2]);
  });

  it('a missing campaign is an ApiError, not a crash', async () => {
    stubDonations({ get: vi.fn().mockResolvedValue({ ok: true, value: null }) });

    await expect(fetchCampaignById(9)).rejects.toBeInstanceOf(ApiError);
  });

  it('keeps a real page as it is', () => {
    expect(
      toPage({
        content: [1, 2],
        totalElements: 9,
        totalPages: 5,
        pageNum: 2,
        pageSize: 2,
        last: false,
      }),
    ).toEqual({
      content: [1, 2],
      totalElements: 9,
      totalPages: 5,
      pageNum: 2,
      pageSize: 2,
      last: false,
    });
  });
});

describe('submitDonation', () => {
  const payload = { merchantUid: 'M-1', donatorName: '홍길동', graduationYear: null };

  it('returns the saved record', async () => {
    const record = {
      campaignName: '유니세프',
      imageUrl: null,
      amount: 5000,
      donatorName: '홍길동',
    };
    stubDonations({
      submit: vi.fn().mockResolvedValue({ ok: true, value: { status: 'saved', record } }),
    });

    await expect(submitDonation(payload)).resolves.toEqual(record);
  });

  it.each(['queued', 'already'] as const)(
    'goes on with local values when main answers %s (the payment is done)',
    async (status) => {
      stubDonations({ submit: vi.fn().mockResolvedValue({ ok: true, value: { status } }) });

      await expect(submitDonation(payload)).resolves.toMatchObject({ donatorName: '홍길동' });
    },
  );

  it('sends the photo bytes when there is one', async () => {
    const submit = vi.fn().mockResolvedValue({ ok: true, value: { status: 'already' } });
    stubDonations({ submit });
    const photo = { bytes: new Uint8Array([1, 2, 3]), mime: 'image/jpeg' };

    await submitDonation(payload, photo);

    expect(submit).toHaveBeenCalledWith({ data: payload, photo });
  });
});

describe('processPayment', () => {
  it('resolves on ok', async () => {
    stubDonations({
      pay: vi
        .fn()
        .mockResolvedValue({ ok: true, value: { kind: 'ok', message: '기부 결제 성공' } }),
    });

    await expect(processPayment(payRequest)).resolves.toEqual({ message: '기부 결제 성공' });
  });

  it.each([
    [{ kind: 'timeout' }, PAYMENT_TIMEOUT_CODE],
    [{ kind: 'connection' }, PAYMENT_CONNECTION_CODE],
    [{ kind: 'declined', errorCode: 'TL3800_4001', message: '승인 거절' }, 'TL3800_4001'],
  ])('turns %o into ApiError with errorCode %s', async (outcome, errorCode) => {
    stubDonations({ pay: vi.fn().mockResolvedValue({ ok: true, value: outcome }) });

    await expect(processPayment(payRequest)).rejects.toMatchObject({ name: 'ApiError', errorCode });
  });
});

describe('dataUrlToPhoto', () => {
  it('decodes a base64 data: URL into bytes and its mime', () => {
    const photo = dataUrlToPhoto(`data:image/jpeg;base64,${btoa('\xff\xd8\xff')}`);
    expect(photo?.mime).toBe('image/jpeg');
    expect(Array.from(photo?.bytes ?? [])).toEqual([0xff, 0xd8, 0xff]);
  });

  it('decodes a percent-encoded data: URL byte for byte', () => {
    expect(Array.from(dataUrlToPhoto('data:image/jpeg,%FF%D8a')?.bytes ?? [])).toEqual([
      0xff, 0xd8, 0x61,
    ]);
  });

  it.each([null, '', 'https://example.com/a.jpg', 'blob:abc', 'data:image/jpeg;base64,'])(
    'gives null for %s',
    (url) => {
      expect(dataUrlToPhoto(url)).toBeNull();
    },
  );
});

describe('school names', () => {
  it("uses the server's official name instead of adding 등학교 to a short name", () => {
    expect(toSchoolFullName({ name: '덕성여고', officialName: '덕성여자고등학교' })).toBe(
      '덕성여자고등학교',
    );
  });

  it('falls back to the old rule without an official name', () => {
    expect(toSchoolFullName({ name: '경복고', officialName: null })).toBe('경복고등학교');
    expect(toSchoolFullName({ name: '경복고등학교' })).toBe('경복고등학교');
  });
});

describe('mobile certificate QR', () => {
  it('points at the public donation web app, not the kiosk origin', () => {
    const url = buildMobileCertificateUrl({ amount: 10000, date: '2026-12-03', name: '홍길동' });
    expect(url.startsWith('https://witglobaldonation.vercel.app#/mobile-certificate?')).toBe(true);
  });
});
