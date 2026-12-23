// The home's search row (HomeSearchRow): where each site puts it, standing and in ♿, with the keyboard
// opening under it. What a search finds is in search.spec and jeju.spec.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type Site } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi();
});
test.afterAll(async () => api.close());

/** Artboard px: the row's top, the field's and the language button's left, and the keyboard's first letter. */
interface Row {
  top: number;
  field: number;
  fieldWidth: number;
  lang: number;
  key: number;
}
const STANDING: Row = { top: 1136, field: 312, fieldWidth: 1536, lang: 1900, key: 1591 };
const LOW: Row = { top: 1935, field: 176, fieldWidth: 1629, lang: 1855, key: 2390 };
const LOTTE_LOW: Row = { top: 1964, field: 196, fieldWidth: 1536, lang: 1784, key: 2419 };

const SITES: readonly { site: Site; standing: Row; low: Row }[] = [
  {
    site: 'W001',
    standing: { ...STANDING, top: 778, key: 1233 },
    low: { ...STANDING, top: 1486, key: 1941 },
  },
  { site: 'W004', standing: STANDING, low: LOW },
  { site: 'W005', standing: { ...STANDING, key: 1588 }, low: LOW },
  { site: 'W009', standing: STANDING, low: { ...LOW, top: 1936, key: 2391 } },
  {
    site: 'W012',
    standing: { ...STANDING, top: 1169, field: 320, lang: 1908, key: 1601 },
    low: LOTTE_LOW,
  },
  { site: 'W013', standing: STANDING, low: LOTTE_LOW },
  { site: 'W015', standing: STANDING, low: LOW },
];

/** An element's left, top and width on the 2160-wide artboard in the middle of the window. */
async function place(main: Page, target: Locator) {
  const [root, box] = await Promise.all([main.locator('#root').boundingBox(), target.boundingBox()]);
  if (!root || !box) throw new Error('not drawn');
  const px = root.height / 3840;
  const left = root.x + (root.width - 2160 * px) / 2;
  return {
    left: Math.round((box.x - left) / px),
    top: Math.round((box.y - root.y) / px),
    width: Math.round(box.width / px),
  };
}

for (const { site, standing, low } of SITES) {
  test(`${site} home search row stands on its frame, standing and in ♿`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const field = main.locator('button[class*="searchInput"], [class*="searchField"]').first();
    const lang = main.locator('button', { hasText: /^KR$/ }).first();
    const key = main.locator('button', { hasText: /^ㅂ$/ }).first();
    const row = async (): Promise<Omit<Row, 'key'>> => {
      const [f, l] = await Promise.all([place(main, field), place(main, lang)]);
      return { top: f.top, field: f.left, fieldWidth: f.width, lang: l.left };
    };
    const expectRow = async ({ key: keyTop, ...expected }: Row): Promise<void> => {
      await expect.poll(row).toEqual(expected);
      await field.click();
      await expect.poll(async () => (await place(main, key)).top).toBe(keyTop);
      // A tap beside the keyboard, at the top of the artboard, puts it away.
      const root = (await main.locator('#root').boundingBox())!;
      await main.mouse.click(root.x + root.width / 2, root.y + 3);
      await expect(key).toHaveCount(0);
    };
    try {
      await expectRow(standing);
      await main
        .getByRole('button', { name: /저상 화면|낮은 화면|베리어프리|배리어프리/ })
        .locator('visible=true')
        .first()
        .click();
      await expectRow(low);
    } finally {
      await kiosk.close();
    }
  });
}
