// 제주: the two-site web page and 검색, both on the components 롯데 shares.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

test('W011 탐나오·제주큐랑 marks the open tab and hands its site to the phone', async () => {
  const kiosk = await launchKiosk({ site: 'W011', apiBase: api.url });
  const { main } = kiosk;
  const tab = (name: string) => main.getByRole('button', { name, exact: true });
  const ORANGE = 'rgb(255, 127, 15)';
  try {
    // The tile, not the tab of the page waiting behind the home.
    await main.locator('button[class*="_tile_"]', { hasText: '탐나오' }).click();
    await expect(tab('탐나오')).toHaveCSS('background-color', ORANGE);
    await expect(tab('제주큐랑')).not.toHaveCSS('background-color', ORANGE);
    await tab('제주큐랑').click();
    await expect(tab('제주큐랑')).toHaveCSS('background-color', ORANGE);
    await expect(tab('탐나오')).not.toHaveCSS('background-color', ORANGE);
    await expect(main.locator('webview[src*="tamnao"]')).toHaveCount(1);
    await expect(main.locator('webview[src*="jejuqrang"]')).toHaveCount(1);
  } finally {
    await kiosk.close();
  }
});

for (const { site, keys, found, empty } of [
  { site: 'W009', keys: 'ㅈㅔㅈㅜ', found: /제주/, empty: "'제주ㅋ' 검색 결과가 없습니다" },
  {
    site: 'W012',
    keys: 'ㅁㅕㄴㅅㅔ',
    found: /면세/,
    empty: '검색하신 단어와 맞는 매장이 없습니다.',
  },
] as const) {
  test(`${site} 검색 finds shops, opens one and says when there are none`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const field = main.locator('[class*="searchField"]').first();
    const type = async (letters: string): Promise<void> => {
      for (const letter of letters)
        await main.getByRole('button', { name: letter, exact: true }).first().click();
      await main.getByRole('button', { name: '검색', exact: true }).last().click();
    };
    const results = main.locator('[class*="_list_"]:not(nav *) button');
    try {
      await field.click();
      await type(keys);
      await expect(main.getByRole('heading', { name: '검색' })).toBeVisible();
      await expect(results.first()).toContainText(found);
      await results.first().click();
      await expect(field).toHaveCount(0);
      await main.getByRole('button', { name: '뒤로', exact: true }).first().click();
      await field.click();
      await type('ㅋ');
      await expect(main.getByText(empty)).toBeVisible();
    } finally {
      await kiosk.close();
    }
  });
}
