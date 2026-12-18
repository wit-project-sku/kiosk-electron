// TAX-FREE's 가맹점 page prints who handles merchant sign-up. 인사동 has its own association; every
// other site must name WIT GLOBAL, whose page has no Korean version yet (English stands in).
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

const CONTACT_PAGE = [
  { site: 'W001', page: /tab3-ko/ },
  { site: 'W004', page: /tab3-en/ },
  { site: 'W005', page: /tab3-en/ },
] as const;

for (const { site, page } of CONTACT_PAGE) {
  test(`${site} TAX-FREE shows its own 가맹점 contact`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const tab = (name: string) =>
      main.getByRole('button', { name, exact: true }).locator('visible=true');
    try {
      await main
        .getByRole('button', { name: /^TAX-FREE/ })
        .first()
        .click();
      await tab('텍스프리 소개').click();
      await expect(main.getByRole('button', { name: 'Next page' })).toBeVisible();
      await tab('텍스프리 가맹점 신청').click();
      await expect(main.locator('[class*="merchant"] img')).toHaveAttribute('src', page);
    } finally {
      await kiosk.close();
    }
  });
}
