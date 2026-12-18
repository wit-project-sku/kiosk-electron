// The homes' three feature cards end where the white tile panel under them does, standing and in ♿.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type Site } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

// W008 is the same home as W009, behind its 시스템 점검 notice.
const SITES_WITH_PANEL: readonly Site[] = [
  'W001',
  'W004',
  'W005',
  'W009',
  'W011',
  'W012',
  'W013',
  'W014',
  'W015',
];

for (const site of SITES_WITH_PANEL) {
  test(`${site} home: the card row is as wide as the tile panel`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const cards = main.locator('[class*="_cards_"], [class*="_quickRow_"]').first().locator('> *');
    /** The white sheet under the tiles: the notice above the cards is a panel too. */
    const panelBox = (): Promise<{ x: number; y: number; width: number } | undefined> =>
      main.locator('[class*="_gridCard_"], [class*="_panel_"]').evaluateAll((panels) => {
        const sheet = panels.find(
          (panel) => getComputedStyle(panel).backgroundColor === 'rgba(255, 255, 255, 0.7)',
        );
        return sheet?.getBoundingClientRect().toJSON();
      });
    const check = async (): Promise<void> => {
      await expect(cards).toHaveCount(3);
      const [first, last, plate] = await Promise.all([
        cards.first().boundingBox(),
        cards.last().boundingBox(),
        panelBox(),
      ]);
      if (!first || !last || !plate) throw new Error('not drawn');
      expect(Math.abs(first.x - plate.x)).toBeLessThan(1);
      expect(Math.abs(last.x + last.width - plate.x - plate.width)).toBeLessThan(1);
      expect(first.y + first.height).toBeLessThan(plate.y);
    };
    try {
      await check();
      await main
        .getByRole('button', { name: /저상 화면|낮은 화면|베리어프리|배리어프리/ })
        .locator('visible=true')
        .first()
        .click();
      await check();
    } finally {
      await kiosk.close();
    }
  });
}
