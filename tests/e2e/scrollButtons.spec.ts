// The ▲▼ of 제주, 롯데, their 검색 and every site's 이벤트 stand where each screen's frame puts them, standing and in ♿,
// and scroll the list. (렌트카 is on W008 only, closed for maintenance: maintenance.spec.) The other sites' lists: lists.spec, attractions.spec.
import { expect, test, type Page } from '@playwright/test';
import { requestKey, startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type Site } from './support/launch';

/** Tops of ▲ and ▼, in artboard px. */
type Tops = readonly [up: number, down: number];
const STANDING: Tops = [2103, 2223];
const LOW: Tops = [2223, 2343];
const LOW_WIDE: Tops = [2223, 2428];

interface Screen {
  name: string;
  /** The home button that opens it. */
  tile: RegExp;
  /** A tab to press once there. */
  tab?: string;
  /** null: no ▲▼ in that mode. */
  standing: Tops | null;
  low: Tops;
}

/** 인사동 이벤트 in ♿: they go down with the page, under the bar and the promo. */
const LOW_WITH_PAGE: Tops = [2822, 2942];

const SCREENS: Partial<Record<Site, readonly Screen[]>> = {
  W001: [{ name: '이벤트', tile: /이벤트/, standing: STANDING, low: LOW_WITH_PAGE }],
  W004: [{ name: '이벤트', tile: /이벤트/, standing: STANDING, low: STANDING }],
  W005: [{ name: '이벤트', tile: /이벤트/, standing: STANDING, low: STANDING }],
  W009: [
    { name: '뭐먹지', tile: /뭐먹지/, standing: STANDING, low: LOW_WIDE },
    { name: '여기는 제주도', tile: /^여기는 제주도/, tab: '문화', standing: STANDING, low: LOW_WIDE },
    { name: '여객터미널 안내', tile: /^여객터미널 안내/, standing: null, low: LOW },
  ],
  W011: [
    { name: '제주세계유산', tile: /^제주세계유산(?!센터)/, tab: '세계지질공원', standing: STANDING, low: LOW_WIDE },
  ],
  W012: [
    { name: '뭐먹지', tile: /뭐먹지/, standing: STANDING, low: LOW },
    { name: '이벤트', tile: /롯데 이벤트/, standing: STANDING, low: LOW },
  ],
};

const EVENTS = Array.from({ length: 12 }, (_, i) => ({
  eventId: i + 1,
  title: `행사 ${i + 1}`,
  location: '롯데월드몰',
  eventCategory: 'SHOW',
  mainImage: '{{BASE}}/img/event.png',
}));

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({
    answers: {
      'GET /api/lotte/events?kioskId=12': EVENTS,
      ...Object.fromEntries(
        ['INSA', 'OSAN', 'HWASEONG'].map((region) => [
          requestKey('GET', `/api/events?eventRegion=${region}&eventCategory=ALL&pageNum=1&pageSize=30`),
          EVENTS,
        ]),
      ),
    },
  });
});
test.afterAll(async () => api.close());

const button = (main: Page, name: string | RegExp) =>
  main.getByRole('button', { name, exact: true }).locator('visible=true').first();

/** Where ▲ and ▼ stand, or null when the screen draws none. */
async function tops(main: Page): Promise<Tops | null> {
  const [root, up, down] = await Promise.all(
    [main.locator('#root'), button(main, '위로'), button(main, '아래로')].map((l) =>
      l.boundingBox({ timeout: 2_000 }).catch(() => null),
    ),
  );
  if (!root || !up || !down) return null;
  const px = (y: number): number => Math.round(((y - root.y) / root.height) * 3840);
  return [px(up.y), px(down.y)];
}

const toggleLow = (main: Page) => button(main, /저상 화면|낮은 화면|베리어프리|배리어프리/).click();

for (const [site, screens] of Object.entries(SCREENS) as [Site, readonly Screen[]][]) {
  test(`${site} ▲▼ stand on their frames, standing and in ♿`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    try {
      for (const { name, tile, tab, standing, low } of screens) {
        await test.step(name, async () => {
          await button(main, tile).click();
          if (tab) await button(main, tab).click();
          await expect.poll(() => tops(main), { message: `${name} standing` }).toEqual(standing);
          await toggleLow(main);
          await expect.poll(() => tops(main), { message: `${name} ♿` }).toEqual(low);
          await toggleLow(main);
          await button(main, /^홈/).click();
        });
      }
    } finally {
      await kiosk.close();
    }
  });
}

for (const { site, word } of [
  { site: 'W009', word: 'ㅈㅔㅈㅜ' },
  { site: 'W012', word: 'ㅁㅕㄴㅅㅔ' },
] as const) {
  test(`${site} 검색 has its ▲▼ on the frame, and ▼ scrolls the results`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const results = main.locator('[class*="_list_"]:not(nav *)');
    try {
      await main.locator('[class*="searchField"]').first().click();
      for (const letter of word) await button(main, letter).click();
      await main.getByRole('button', { name: '검색', exact: true }).last().click();
      await expect(results.getByRole('button').first()).toBeVisible();
      await expect.poll(() => tops(main)).toEqual(STANDING);
      if (site === 'W009') {
        const first = results.getByRole('button').first();
        const before = (await first.boundingBox())?.y ?? 0;
        await button(main, '아래로').click();
        await expect.poll(async () => (await first.boundingBox())?.y).toBeLessThan(before);
      }
      await toggleLow(main);
      await expect.poll(() => tops(main)).toEqual(LOW_WIDE);
    } finally {
      await kiosk.close();
    }
  });
}
