// Web pages loaded before the visitor opens them: collapsed out of sight while they wait, over the page
// when open, and the same <webview> all along, so nothing loads twice.
import { expect, test, type Page } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi();
});
test.afterAll(async () => api.close());

/** Every <webview>: whether a zero-size box clips it away, and the mark an earlier call left on it. */
const webviews = (main: Page, mark?: string) =>
  main.evaluate((m) => {
    const clipped = (el: Element): boolean => {
      for (let p = el.parentElement; p; p = p.parentElement)
        if (p.offsetWidth === 0 && getComputedStyle(p).overflow === 'hidden') return true;
      return false;
    };
    return [...document.querySelectorAll('webview')].map((el) => {
      if (m) el.setAttribute('data-mark', m);
      return { hidden: clipped(el), mark: el.getAttribute('data-mark') };
    });
  }, mark);

for (const { site, tile } of [
  { site: 'W001', tile: /^TAX/i },
  { site: 'W004', tile: /^위드마켓/ },
  { site: 'W004', tile: /^TAX/i },
  { site: 'W011', tile: /^탐나오/ },
  { site: 'W015', tile: /^TAX/i },
] as const) {
  test(`${site} ${tile.source} waits collapsed, opens, and goes back to waiting`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    /** The one on show: a waiting page has a 홈 button too. */
    const press = async (name: RegExp): Promise<void> => {
      for (const button of await main.getByRole('button', { name }).all()) {
        const onTop = await button.evaluate((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        });
        if (onTop) return button.click();
      }
      throw new Error(`no ${name.source} on show`);
    };
    try {
      await expect.poll(async () => (await webviews(main)).length).toBeGreaterThan(0);
      const waiting = await webviews(main, 'boot');
      expect(waiting.every((w) => w.hidden)).toBe(true);

      await press(tile);
      await expect.poll(async () => (await webviews(main)).some((w) => !w.hidden)).toBe(true);
      expect((await webviews(main)).filter((w) => !w.hidden).every((w) => w.mark === 'boot')).toBe(true);

      await press(/^(홈|홈으로)$/);
      await expect.poll(async () => (await webviews(main)).every((w) => w.hidden)).toBe(true);
      expect(await webviews(main)).toEqual(waiting.map(() => ({ hidden: true, mark: 'boot' })));
    } finally {
      await kiosk.close();
    }
  });
}
