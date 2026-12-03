// The 기부 screens drawn by the app (DONATION_NATIVE): they open from the home tile
// on every site with 기부, come back home through their own home button, start
// clean on every opening, keep their styles to themselves and draw their font
// with no network.
import { expect, test, type Page } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { appWindowErrors, launchKiosk, type Site } from './support/launch';

/** One site per layout that runs 기부 (제주: 유산본부 — its button set has the tile). */
const SITES_WITH_DONATION: Site[] = ['W003', 'W004', 'W005', 'W011'];

const ENTRY_TITLE_KO = '기부할 대상을 선택해주세요';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi();
});
test.afterAll(async () => api.close());

const shown = (page: Page, text: string | RegExp) =>
  page.getByText(text).locator('visible=true').first();

async function openDonation(main: Page): Promise<void> {
  await main.getByRole('button', { name: /^기부/ }).locator('visible=true').first().click();
  await expect(main.locator('.donation-root')).toBeVisible();
}

async function donationHome(main: Page): Promise<void> {
  await main.locator('.donation-root').getByRole('button', { name: '처음으로' }).first().click();
  await expect(main.locator('.donation-root')).toHaveCount(0);
}

for (const site of SITES_WITH_DONATION) {
  // eslint-disable-next-line no-empty-pattern -- Playwright requires the fixture object pattern
  test(`${site} opens the native donation screens and returns home`, async ({}, testInfo) => {
    const unmatchedBefore = api.unmatched.length;
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    try {
      const { main } = kiosk;
      await openDonation(main);
      await expect(shown(main, ENTRY_TITLE_KO)).toBeVisible();
      await main.screenshot({ path: testInfo.outputPath(`${site}-entry.png`) });

      await donationHome(main);
      await expect(
        main.getByRole('button', { name: /^기부/ }).locator('visible=true').first(),
      ).toBeVisible();

      expect(api.unmatched.slice(unmatchedBefore), 'requests without a recorded fixture').toEqual(
        [],
      );
      expect(appWindowErrors(kiosk.errors).filter((e) => e.includes('pageerror'))).toEqual([]);
    } finally {
      await kiosk.close();
    }
  });
}

test('re-entry starts clean', async () => {
  const kiosk = await launchKiosk({ site: 'W003', apiBase: api.url });
  try {
    const { main } = kiosk;
    await openDonation(main);
    await main.getByRole('button', { name: /교복/ }).locator('visible=true').first().click();
    await main.locator('.school-chip').first().click();
    // School detail: the recorded school's full name is on screen.
    await expect(shown(main, '경복고등학교')).toBeVisible();

    await donationHome(main);
    await openDonation(main);
    // Back at the entry page, nothing of the previous visitor's school left.
    await expect(shown(main, ENTRY_TITLE_KO)).toBeVisible();
    await expect(main.locator('.donation-root').getByText('경복고등학교')).toHaveCount(0);
  } finally {
    await kiosk.close();
  }
});

test('styles do not leak into the kiosk', async () => {
  const kiosk = await launchKiosk({ site: 'W003', apiBase: api.url });
  try {
    const { main } = kiosk;
    const probe = () =>
      main.evaluate(() => {
        const read = (el: Element | null) => {
          if (!el) return null;
          const cs = getComputedStyle(el);
          return [cs.fontFamily, cs.boxSizing, cs.backgroundColor, cs.color].join(' | ');
        };
        const tile = [...document.querySelectorAll('button')].find((b) =>
          b.innerText.startsWith('기부'),
        );
        return {
          html: read(document.documentElement),
          body: read(document.body),
          root: read(document.getElementById('root')),
          tile: read(tile ?? null),
        };
      });
    const before = await probe();
    await openDonation(main);
    await donationHome(main);
    expect(await probe()).toEqual(before);
  } finally {
    await kiosk.close();
  }
});

test('the donation font loads offline, with no CSP violation', async () => {
  const kiosk = await launchKiosk({ site: 'W003', apiBase: api.url });
  try {
    const { main } = kiosk;
    await openDonation(main);
    const loaded = await main.evaluate(async () => {
      await document.fonts.load('32px Paperlogy');
      await document.fonts.ready;
      return [...document.fonts].some(
        (f) => f.family.includes('Paperlogy') && f.status === 'loaded',
      );
    });
    expect(loaded).toBe(true);
    expect(kiosk.errors.filter((e) => /Content Security Policy|jsdelivr/i.test(e))).toEqual([]);
  } finally {
    await kiosk.close();
  }
});
