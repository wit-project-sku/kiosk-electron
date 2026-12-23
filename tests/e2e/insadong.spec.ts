// 인사동's 도와줘, 화장실 and 미술관: the shared ShopList with the frame's own tabs.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

test('W001 도와줘, 화장실 and 미술관 draw every tab of the frame, rows or not', async () => {
  const kiosk = await launchKiosk({ site: 'W001', apiBase: api.url });
  const { main } = kiosk;
  // TAX-FREE waits behind every screen with tabs of its own.
  const results = main.locator('[class*="_results_"]');
  const tabs = results.locator('[class*="_tabs_"] button');
  const open = results.locator('[class*="tabSelected"]');
  const button = (name: string | RegExp) =>
    main.getByRole('button', { name }).locator('visible=true').first();
  try {
    await button(/^도와줘/).click();
    await expect(tabs).toHaveText([
      '안내소',
      '편의점',
      '병원',
      '약국',
      '은행',
      '환전소',
      '종교',
      '화장실',
      '흡연장소',
      '기타',
    ]);
    await expect(open).toHaveText('안내소');
    await button('종교').click();
    await button(/중앙교회/).click();
    await expect(tabs).toHaveCount(0);
    await button('뒤로').click();
    await expect(tabs).toHaveCount(10);
    await kiosk.main.getByRole('button', { name: '메뉴' }).first().click();
    await kiosk.main
      .getByRole('navigation', { name: 'Menu' })
      .getByRole('button', { name: /^HOME/ })
      .click();

    await button('화장실').click();
    await expect(open).toHaveText('화장실');
    await kiosk.main.getByRole('button', { name: '메뉴' }).first().click();
    await kiosk.main
      .getByRole('navigation', { name: 'Menu' })
      .getByRole('button', { name: /^HOME/ })
      .click();

    await button(/^인사동 미술관/).click();
    await expect(tabs).toHaveText(['고미술', '화랑', '표구', '전시관', '역사유적지', '기타']);
    await expect(main.getByText('마이아트옥션')).toBeVisible();
  } finally {
    await kiosk.close();
  }
});
