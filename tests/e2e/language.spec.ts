// 언어선택: one picker on every site. The chosen language is marked, and its cards stay on the screen
// and off the header and the banner, standing and in ♿.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type Site } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

const SITES_TO_CHECK: readonly Site[] = ['W001', 'W004', 'W005', 'W009', 'W012', 'W015'];

for (const site of SITES_TO_CHECK) {
  test(`${site} 언어선택 marks the language picked and keeps its place in ♿`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const button = (name: string | RegExp) =>
      main.getByRole('button', { name }).locator('visible=true').first();
    const cards = main.locator('button[aria-pressed]').filter({ hasText: /^[A-Z]{2}/ });
    const chosen = main.locator('button[aria-pressed="true"]').filter({ hasText: /^[A-Z]{2}/ });
    /** First and last card, in artboard px. */
    const edges = async (): Promise<{ top: number; bottom: number }> => {
      const boxes = await Promise.all([cards.first().boundingBox(), cards.last().boundingBox()]);
      const [first, last] = boxes;
      if (!first || !last) throw new Error('no cards');
      const px = first.width / 875;
      const top = (await main.locator('#root').boundingBox())?.y ?? 0;
      return { top: (first.y - top) / px, bottom: (last.y + last.height - top) / px };
    };
    try {
      await button(/언어|^KR/).click();
      await expect(cards).toHaveCount(8);
      await expect(chosen).toContainText('한국어');
      const standing = await edges();
      expect(standing.top).toBeGreaterThan(1400);
      expect(standing.bottom).toBeLessThan(3267);

      await cards.filter({ hasText: 'English' }).click();
      await expect(chosen).toHaveCount(1);
      await expect(chosen).toContainText('English');

      await button(/저상 화면|낮은 화면|베리어프리|배리어프리/).click();
      const low = await edges();
      expect(low.top).toBeGreaterThan(standing.top);
      expect(low.bottom).toBeLessThanOrEqual(3840);
    } finally {
      await kiosk.close();
    }
  });
}
