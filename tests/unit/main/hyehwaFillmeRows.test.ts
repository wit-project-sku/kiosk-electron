import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getValues } = vi.hoisted(() => ({ getValues: vi.fn() }));

vi.mock('@main/core/logger', () => ({
  createLogger: () => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));
vi.mock('@main/core/GoogleSyncConfig', () => ({
  isGoogleSyncConfigured: () => true,
  getGoogleSyncConfig: () => ({ sheetId: 'env', contentRange: 'Content!A:E', analyticsTab: 'A' }),
}));
vi.mock('../../../src/main/services/sync/google/SheetsClient', () => ({
  SheetsClient: class {
    constructor(private readonly config: { sheetId: string }) {}
    getValues = (range: string) => getValues(this.config.sheetId, range);
  },
}));

const { GoogleSheetsSyncTransport, contentSheetIdFor } =
  await import('../../../src/main/services/sync/GoogleSheetsSyncTransport');

const HYEHWA_SHEET = [
  ['Num', 'Key', 'Korean', 'English'],
  ['1', 'NoticeContent', '', ''],
  ['2', 'MainButton_Here', '여기는 혜화', 'Hyehwa'],
];

const JEJU_SHEET = [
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

/** The Sheets answer per spreadsheet and tab; any other tab does not exist. */
const answer = async (sheetId: string, range: string): Promise<string[][]> => {
  if (sheetId === contentSheetIdFor('HYEHWA') && range.startsWith('Localization_Hyehwa!'))
    return HYEHWA_SHEET;
  if (sheetId === contentSheetIdFor('JEJU_AIRPORT')) return JEJU_SHEET;
  throw new Error('Unable to parse range');
};

describe('혜화 reads its own sheet plus the FillMe rows of the 제주 tab', () => {
  beforeEach(() => {
    getValues.mockReset();
  });

  it('stores both, and nothing else of 제주', async () => {
    getValues.mockImplementation(answer);
    const { transport, replaceLanguage } = transportFor('W015');

    await transport.downloadContent();

    expect(replaceLanguage).toHaveBeenCalledWith('ko', {
      Fillme_title: 'AI 손톱 건강 분석',
      MainButton_Here: '여기는 혜화',
    });
    expect(replaceLanguage).toHaveBeenCalledWith('en', {
      Fillme_title: 'AI Nail Health Analysis',
      MainButton_Here: 'Hyehwa',
    });
  });

  it('keeps the stored rows when the sheet cannot be read', async () => {
    getValues.mockRejectedValue(new Error('offline'));
    const { transport, replaceLanguage } = transportFor('W015');

    await transport.downloadContent();

    expect(replaceLanguage).not.toHaveBeenCalled();
  });
});
