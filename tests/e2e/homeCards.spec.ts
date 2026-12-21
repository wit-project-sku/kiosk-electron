// The homes' three feature cards end where the white tile panel under them does, standing and in ♿,
// and are one size on every site.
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

/** homeCardBase.module.css --home-card-height. */
const CARD_HEIGHT = 310;
/** 뭐하지 · 마켓 · 이벤트, one width (homeCardBase .even). ♿'s row is shorter. */
const CARD_WIDTHS = [610, 610, 610];
const CARD_WIDTHS_LOW = [595, 595, 595];
/** 화성 keeps the long first card its 교통상황 layout needs (.wide / .narrow). */
const HWASEONG_WIDTHS = [750, 540, 540];
const HWASEONG_WIDTHS_LOW = [706, 540, 540];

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
    const check = async (widths: readonly number[]): Promise<void> => {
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
      const search = await main.locator('[class*="_searchRow_"]').first().boundingBox();
      const notice = await main
        .locator('[class*="_panel_"], [class*="_notice"]')
        .filter({ has: main.getByTestId('home-notice') })
        .last()
        .boundingBox();
      if (!search || !notice) throw new Error('not drawn');
      expect(notice.y + notice.height).toBeLessThan(search.y);
      expect(search.y + search.height).toBeLessThan(first.y);
      const heights = await cards.evaluateAll((all) =>
        all.map((card) => (card as HTMLElement).offsetHeight),
      );
      expect(heights).toEqual([CARD_HEIGHT, CARD_HEIGHT, CARD_HEIGHT]);
      const drawn = await cards.evaluateAll((all) =>
        all.map((card) => (card as HTMLElement).offsetWidth),
      );
      expect(drawn).toEqual(widths);
    };
    try {
      await check(site === 'W005' ? HWASEONG_WIDTHS : CARD_WIDTHS);
      await main
        .getByRole('button', { name: /저상 화면|낮은 화면|베리어프리|배리어프리/ })
        .locator('visible=true')
        .first()
        .click();
      await check(site === 'W005' ? HWASEONG_WIDTHS_LOW : CARD_WIDTHS_LOW);
    } finally {
      await kiosk.close();
    }
  });
}
