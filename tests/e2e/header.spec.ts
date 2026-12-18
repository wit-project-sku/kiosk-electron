// The sub-page headers: a description on two lines stays off the page under it. FlowHeader (화성)
// moves the page down; FixedHeader (혜화) opens the lines inside its own row.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

for (const { site, tabsTop } of [
  { site: 'W005', tabsTop: 'lower' },
  { site: 'W015', tabsTop: 'same' },
] as const) {
  test(`${site} 환율 keeps a two-line description off its tabs, and 홈 goes home`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const button = (name: string | RegExp) =>
      main.getByRole('button', { name }).locator('visible=true').first();
    const box = async (text: RegExp) => {
      const found = await main.getByText(text).locator('visible=true').first().boundingBox();
      if (!found) throw new Error(`no ${text.source}`);
      return found;
    };
    try {
      await main
        .getByText(/^환율$/)
        .locator('visible=true')
        .first()
        .click();
      const korean = await box(/^실시간 환율$/);
      await button(/^홈/).click();

      await button(/언어|^KR/).click();
      await main.getByText('Русский', { exact: true }).click();
      await button(/^홈/).click();
      await main
        .getByText(/^Обмен/)
        .locator('visible=true')
        .first()
        .click();
      const description = await box(/^Добро пожаловать/);
      const tab = await box(/времени$/);
      expect(description.y + description.height).toBeLessThanOrEqual(tab.y);
      if (tabsTop === 'lower') expect(tab.y).toBeGreaterThan(korean.y + 5);
      else expect(Math.abs(tab.y - korean.y)).toBeLessThan(2);

      await expect(button(/^Калькулятор$/)).toBeVisible();
      await button(/^홈/).click();
      // The calculator's tab: the homes have words of the rest.
      await expect(button(/^Калькулятор$/)).toHaveCount(0);
    } finally {
      await kiosk.close();
    }
  });
}
