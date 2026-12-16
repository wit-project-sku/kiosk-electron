import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getValues, sheetIds } = vi.hoisted(() => ({
  getValues: vi.fn(),
  sheetIds: [] as string[],
}));

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));
vi.mock('@main/core/GoogleSyncConfig', () => ({
  isGoogleSyncConfigured: () => true,
  getGoogleSyncConfig: () => ({ sheetId: 'env', contentRange: 'Content!A:E', analyticsTab: 'A' }),
}));
vi.mock('../../../src/main/services/sync/google/SheetsClient', () => ({
  SheetsClient: class {
    constructor(config: { sheetId: string }) {
      sheetIds.push(config.sheetId);
    }
    getValues = getValues;
  },
}));

const { GoogleSheetsSyncTransport, contentSheetIdFor } =
  await import('../../../src/main/services/sync/GoogleSheetsSyncTransport');

const SHEET = [
  ['Key', 'Korean', 'English'],
  ['Fillme_title', 'AI 손톱 건강 분석', 'AI Nail Health Analysis'],
  ['Home_Title', '제주 홈', 'Jeju home'],
];

function transportFor(kioskId: string) {
  const replaceLanguage = vi.fn();
  const transport = new GoogleSheetsSyncTransport(
    { get: () => null, upsert: vi.fn() } as never,
    { record: vi.fn() } as never,
    { getConfig: () => ({ kioskId }) } as never,
    { replaceLanguage, clearAll: vi.fn() } as never,
  );
  return { transport, replaceLanguage };
}

describe('혜화 reads the FillMe rows without a content sheet of its own', () => {
  beforeEach(() => {
    getValues.mockReset();
    sheetIds.length = 0;
  });

  it('stores only the Fillme_ rows of the 제주 tab', async () => {
    getValues.mockResolvedValue(SHEET);
    const { transport, replaceLanguage } = transportFor('W015');

    await transport.downloadContent();

    expect(sheetIds).toContain(contentSheetIdFor('JEJU_AIRPORT'));
    expect(replaceLanguage).toHaveBeenCalledWith('ko', { Fillme_title: 'AI 손톱 건강 분석' });
    expect(replaceLanguage).toHaveBeenCalledWith('en', { Fillme_title: 'AI Nail Health Analysis' });
  });

  it('keeps the stored rows when the sheet cannot be read', async () => {
    getValues.mockRejectedValue(new Error('offline'));
    const { transport, replaceLanguage } = transportFor('W015');

    await transport.downloadContent();

    expect(replaceLanguage).not.toHaveBeenCalled();
  });
});
