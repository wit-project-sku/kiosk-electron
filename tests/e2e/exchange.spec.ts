// 환율: each tab's label names what it shows. The sheets number the two tabs differently per site
// (제주: 1 = calculator; the others: 1 = live), which once left 인사동's labels swapped.
import { expect, test } from '@playwright/test';
import { IpcEvents } from '@shared/ipc/channels';
import type { ExchangeSnapshot } from '@shared/types/exchange';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type LaunchedKiosk, type Site } from './support/launch';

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

const RATES: ExchangeSnapshot = {
  searchDate: '20261218',
  fetchedAt: '2026-12-18T10:30:00+09:00',
  rates: [
    { code: 'USD', name: 'USD', rate: 1460.5, rateText: '1,460.5' },
    { code: 'JPY(100)', name: 'JPY', rate: 950.12, rateText: '950.12' },
    { code: 'CNH', name: 'CNH', rate: 200, rateText: '200' },
  ],
};

/** The tests run without an Eximbank key: hand the window what main would. */
const sendRates = ({ app }: LaunchedKiosk): Promise<void> =>
  app.evaluate(
    ({ BrowserWindow }, [channel, rates]) => {
      for (const window of BrowserWindow.getAllWindows()) window.webContents.send(channel, rates);
    },
    [IpcEvents.ExchangeChanged, RATES] as const,
  );

for (const site of SITES_WITH_EXCHANGE) {
  test(`${site} 환율 converts what the keypad types, standing and in ♿`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const visible = (text: RegExp) => main.getByText(text).locator('visible=true').first();
    const button = (name: string | RegExp) =>
      main.getByRole('button', { name, exact: true }).locator('visible=true').first();
    const type = async (keys: string): Promise<void> => {
      await button(/^금액/).click({ position: { x: 5, y: 20 } });
      for (const key of keys) {
        // Low on the key and to its right, where ♿'s tabs once lay over 7, 9 and ⌫.
        const box = await button(key).boundingBox();
        if (!box) throw new Error(`no key ${key}`);
        await button(key).click({ position: { x: box.width * 0.85, y: box.height * 0.85 } });
      }
    };
    try {
      await visible(/^환율$/).click();
      await expect(visible(/환율 정보를 불러오지 못했습니다/)).toBeVisible();
      await sendRates(kiosk);
      await expect(visible(/^1,460.5원$/)).toBeVisible();

      await visible(/^환율 ?계산기$/).click();
      await expect(visible(/^1 USD = 1,460.5 KRW$/)).toBeVisible();
      await type('1');
      // No fraction of a won.
      await expect(visible(/^1,461$/)).toBeVisible();
      await button('지우기').click();
      await button('닫기').dispatchEvent('click');

      await button(/저상 화면|베리어프리|배리어프리/).click();
      await type('7890123456');
      await expect(visible(/^789,012,345$/)).toBeVisible();
    } finally {
      await kiosk.close();
    }
  });
}
