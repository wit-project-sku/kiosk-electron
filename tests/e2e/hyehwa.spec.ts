// 혜화 (W015) home: 오색시장's arrangement, with the notice and the twelve tile images left blank.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

test('W015 home draws the 오색시장 arrangement with blank notice and tile art', async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  try {
    const { main } = kiosk;
    await expect(main.getByText('HYEHWA', { exact: true })).toBeVisible();
    await expect(main.getByTestId('home-notice')).toHaveText('');

    // 오색시장's 오늘의 상점 board, filled from the 혜화 catalogue.
    const board = main.getByTestId('notice-board');
    await expect(board).toContainText('오늘의 상점');
    await expect(board).toContainText('종로구');
    await expect(main.getByText('상점 정보 더보기')).toBeVisible();

    const tiles = main.getByTestId('hyehwa-tile');
    await expect(tiles).toHaveCount(12);
    await expect(tiles.locator('img')).toHaveCount(0);

    await expect(main.getByTestId('hyehwa-quick').locator('img')).toHaveCount(3);
    await expect(main.getByText('인사', { exact: false })).toHaveCount(0);

    await expect(main.getByTestId('hyehwa-fillme').locator('img')).toBeVisible();
    await expect(main.getByText('스마트 헬스케어', { exact: true })).toBeVisible();
    await expect(main.getByText('PROMOTION', { exact: false })).toHaveCount(0);

    await expect(main.getByRole('button', { name: '홈으로' })).toBeVisible();
    await expect(main.getByRole('button', { name: '뒤로' })).toBeVisible();
    await main.screenshot({ path: test.info().outputPath('hyehwa-home.png') });
    const lowReach = main.getByRole('button', { name: '저상 화면' });
    await lowReach.click();
    await expect(main.getByText('지금은 베리어프리 모드입니다.')).toBeVisible();
    await main.screenshot({ path: test.info().outputPath('hyehwa-home-low.png') });
    await lowReach.click();
    await expect(main.getByText('지금은 베리어프리 모드입니다.')).toHaveCount(0);
  } finally {
    await kiosk.close();
  }
});
