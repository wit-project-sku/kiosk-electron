// The lists on PlaceList outside 인사동 and 혜화 (insadong.spec, hyehwa.spec): 오색시장, 화성, 고궁안내.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type LaunchedKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

const parts = ({ main }: LaunchedKiosk) => {
  const results = main.locator('[class*="_results_"]');
  return {
    results,
    open: results.locator('[class*="tabSelected"]'),
    tabs: results.locator('[class*="_tabs_"] button'),
    cards: results.locator('button[class*="_card_"]'),
    down: main.getByRole('button', { name: '아래로', exact: true }),
    button: (name: string | RegExp) =>
      main.getByRole('button', { name }).locator('visible=true').first(),
  };
};

test('W004 lists keep the 초성 across tabs, say when none match, and come back from a 상세', async () => {
  const kiosk = await launchKiosk({ site: 'W004', apiBase: api.url });
  const { tabs, open, cards, down, results, button } = parts(kiosk);
  try {
    await button(/뭐먹지/).click();
    await expect(cards.first()).toBeVisible();
    // Two cards fit: nothing to scroll.
    await expect(down).toHaveCount(0);
    await button('ㅎ').click();
    await expect(results.getByText('해당하는 상점이 없습니다')).toBeVisible();
    await tabs.nth(1).click();
    await expect(results.locator('[class*="initialOn"]')).toHaveText('ㅎ');
    await button('ㅎ').click();
    await expect(cards.first()).toBeVisible();

    await cards.first().click();
    await expect(tabs).toHaveCount(0);
    await button('뒤로').click();
    await expect(cards.first()).toBeVisible();
    await kiosk.main.getByRole('button', { name: '메뉴' }).first().click();
    await kiosk.main
      .getByRole('navigation', { name: 'Menu' })
      .getByRole('button', { name: /^HOME/ })
      .click();

    // 화장실 is 도와줘, opened on its tab.
    await button(/^화장실/).click();
    await expect(open).toHaveText('화장실');
  } finally {
    await kiosk.close();
  }
});

test('W005 도와줘 scrolls, 뭐사지 has no tabs, and 전국 휴게소 comes back to itself', async () => {
  const kiosk = await launchKiosk({ site: 'W005', apiBase: api.url });
  const { main } = kiosk;
  const { tabs, open, cards, down, button } = parts(kiosk);
  // The rail's (closed) 네비게이션 메뉴 lists 전국휴게소 too: only the page heading counts.
  const title = main.getByRole('heading', { name: '전국휴게소' });
  try {
    await button(/도와줘/).click();
    await expect(open).toHaveText('상인회');
    await expect(down).toBeVisible();
    await kiosk.main.getByRole('button', { name: '메뉴' }).first().click();
    await kiosk.main
      .getByRole('navigation', { name: 'Menu' })
      .getByRole('button', { name: /^HOME/ })
      .click();

    await button(/뭐사지/).click();
    await expect(cards.first()).toBeVisible();
    await expect(tabs).toHaveCount(0);
    await kiosk.main.getByRole('button', { name: '메뉴' }).first().click();
    await kiosk.main
      .getByRole('navigation', { name: 'Menu' })
      .getByRole('button', { name: /^HOME/ })
      .click();

    await button(/전국\s*휴게소/).click();
    await expect(title).toBeVisible();
    await cards.first().click();
    await expect(tabs).toHaveCount(0);
    // It is elsewhere in Korea: no map of this rest area.
    await expect(main.locator('[class*="egend"]')).toHaveCount(0);
    await button('뒤로').click();
    await expect(title).toBeVisible();
  } finally {
    await kiosk.close();
  }
});

test('W001 고궁안내 lists the palaces above the promo', async () => {
  const kiosk = await launchKiosk({ site: 'W001', apiBase: api.url });
  const { tabs, cards, button } = parts(kiosk);
  try {
    await button(/^고궁/).click();
    await expect(cards.first()).toContainText('경복궁');
    await expect(tabs).toHaveCount(0);
  } finally {
    await kiosk.close();
  }
});

test('W004 상세 puts the no-image plate where a photo fails to load', async () => {
  const kiosk = await launchKiosk({ site: 'W004', apiBase: api.url });
  const { main } = kiosk;
  const { button } = parts(kiosk);
  const photos = main.locator('[class*="galleryCell"]');
  try {
    await main.route('**/img/**', (route) => route.abort());
    await button(/뭐먹지/).click();
    await button('한식').click();
    await button(/부용식당/).click();
    await expect(photos).toHaveCount(4);
    // The plate does not open the lightbox.
    await expect(main.locator('[class*="galleryCell"][data-clickable]')).toHaveCount(0);
    await expect(photos.first().locator('img')).toHaveAttribute('src', /noimage|data:image/);
  } finally {
    await kiosk.close();
  }
});
