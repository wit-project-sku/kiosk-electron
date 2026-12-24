// FlowHeader (인사동, 오색시장, 화성): a description on two lines moves the page under it down.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

test('W005 환율 keeps a two-line description off its tabs, and 홈 goes home', async () => {
  const kiosk = await launchKiosk({ site: 'W005', apiBase: api.url });
  const { main } = kiosk;
  const shown = (text: RegExp) => main.getByText(text).locator('visible=true').first();
  const button = (name: RegExp) =>
    main.getByRole('button', { name }).locator('visible=true').first();
  const box = async (text: RegExp) => {
    const found = await shown(text).boundingBox();
    if (!found) throw new Error(`no ${text.source}`);
    return found;
  };
  try {
    await shown(/^환율$/).click();
    const korean = await box(/^실시간 환율$/);
    await button(/^홈/).click();

    await button(/언어|^KR/).click();
    await main.getByText('Русский', { exact: true }).click();
    await button(/^홈/).click();
    await shown(/^Обмен/).click();
    const description = await box(/^Добро пожаловать/);
    const tab = await box(/времени$/);
    expect(description.y + description.height).toBeLessThanOrEqual(tab.y);
    expect(tab.y).toBeGreaterThan(korean.y + 5);

    // The calculator's tab: the home has words of the rest.
    await expect(button(/^Калькулятор$/)).toBeVisible();
    await button(/^홈/).click();
    await expect(button(/^Калькулятор$/)).toHaveCount(0);
  } finally {
    await kiosk.close();
  }
});
