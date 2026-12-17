// 검색 of the sites on ListSearch: typed on the home, refined in place, opened and come back to.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

for (const { site, keys, word, empty } of [
  { site: 'W001', keys: 'ㅈㅗㅇㄹㅗ', word: '종로', empty: "'종로ㅋ' 검색 결과가 없습니다" },
  {
    site: 'W004',
    keys: 'ㅇㅗㅅㅏㄴ',
    word: '오산',
    empty: '검색하신 단어는 해당 장소나 업체가 존재하지 않습니다.',
  },
  { site: 'W005', keys: 'ㅎㅗㅏㅅㅓㅇ', word: '화성', empty: "'화성ㅋ' 검색 결과가 없습니다" },
  { site: 'W015', keys: 'ㅈㅗㅇㄹㅗ', word: '종로', empty: "'종로ㅋ' 검색 결과가 없습니다" },
] as const) {
  test(`${site} 검색 finds shops from the home, opens one and says when there are none`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const field = main.locator('button[class*="searchInput"], [class*="searchField"]').first();
    const cards = main.locator('[class*="_list_"] button[class*="_card_"]');
    const type = async (letters: string): Promise<void> => {
      for (const letter of letters)
        await main.getByRole('button', { name: letter, exact: true }).first().click();
      await main.getByRole('button', { name: '검색', exact: true }).last().click();
    };
    try {
      await field.click();
      await type(keys);
      await expect(field).toContainText(word);
      // Off the home: its board and tiles are gone.
      await expect(main.getByTestId('home-notice')).toHaveCount(0);
      await expect(cards.first().locator('mark').first()).toHaveText(word);
      const found = await cards.count();

      await cards.first().click();
      await expect(field).toHaveCount(0);
      await main.getByRole('button', { name: '뒤로', exact: true }).first().click();
      await expect(cards).toHaveCount(found);

      await field.click();
      await type('ㅋ');
      await expect(main.getByText(empty)).toBeVisible();
      await expect(cards).toHaveCount(0);
    } finally {
      await kiosk.close();
    }
  });
}
