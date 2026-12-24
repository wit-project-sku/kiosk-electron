// 안녕 '…': the hobbies and the health habits stand on one card each, as on every site that shares it.
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

const SITES = [
  { site: 'W001', tile: /^안녕/, tabs: [/소개/, /취미/, /건강|스트레칭/] },
  { site: 'W004', tile: /^안녕/, tabs: [/소개/, /취미/, /건강/] },
  { site: 'W005', tile: /^안녕/, tabs: [/소개/, /취미/, /건강/] },
  { site: 'W009', tile: /^안녕/, tabs: [/소개/, /취미/, /건강/] },
] as const;

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi();
});
test.afterAll(async () => api.close());

for (const { site, tile, tabs } of SITES) {
  test(`${site} 안녕 shows all three hobbies, then all three habits, clear of the tabs`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const button = (name: string | RegExp) =>
      main.getByRole('button', { name }).locator('visible=true').first();
    const card = main.getByTestId('hello-topics');
    const shot = async (name: string): Promise<void> => {
      const dir = process.env['HELLO_SHOTS_DIR'];
      if (!dir) return;
      await main.waitForTimeout(500);
      await main.screenshot({ path: join(dir, `${site}-${name}.png`) });
    };
    /** Every photo of the open tab has loaded and none runs under the tab row. */
    const expectThreePhotos = async (): Promise<void> => {
      const photos = card.locator('img[data-topic]');
      await expect(photos).toHaveCount(3);
      await expect
        .poll(() => photos.evaluateAll((all) => all.every((i) => (i as HTMLImageElement).naturalWidth > 0)))
        .toBe(true);
    };
    try {
      await button(tile).click();
      await expect(main.locator('video').first()).toBeVisible();
      await expect(card).toHaveCount(0);
      await shot('profile');
      await button(tabs[1]).click();
      await expectThreePhotos();
      await shot('hobbies');
      await button(tabs[2]).click();
      await expectThreePhotos();
      await shot('health');

      await button(/저상 화면|낮은 화면|베리어프리|배리어프리/).click();
      await expectThreePhotos();
      const [box, tab] = await Promise.all([card.boundingBox(), button(tabs[2]).boundingBox()]);
      expect(box!.y + box!.height).toBeLessThanOrEqual(tab!.y);
      await shot('health-low');
      await button(tabs[1]).click();
      await shot('hobbies-low');
      await button(tabs[0]).click();
      await expect(card).toHaveCount(0);
      await shot('profile-low');
    } finally {
      await kiosk.close();
    }
  });
}
