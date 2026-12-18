// 환율: each tab's label names what it shows. The sheets number the two tabs differently per site
// (제주: 1 = calculator; the others: 1 = live), which once left 인사동's labels swapped.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type Site } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

const SITES_WITH_EXCHANGE: readonly Site[] = ['W001', 'W004', 'W005', 'W009', 'W015'];

for (const site of SITES_WITH_EXCHANGE) {
  test(`${site} 환율: the calculator opens from the tab that says calculator`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    try {
      const { main } = kiosk;
      const visible = (text: RegExp) => main.getByText(text).locator('visible=true').first();
      await visible(/^환율$/).click();
      await expect(visible(/^실시간 환율$/)).toBeVisible();
      await expect(main.getByText('기준 환율').locator('visible=true')).toHaveCount(0);

      await visible(/^환율 ?계산기$/).click();
      await expect(visible(/^기준 환율$/)).toBeVisible();
    } finally {
      await kiosk.close();
    }
  });
}
