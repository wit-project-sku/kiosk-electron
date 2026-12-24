// The 기부 screens drawn by the app (DONATION_NATIVE): they open from the home tile
// on every site with 기부, come back home through their own home button, start
// clean on every opening, keep their styles to themselves and draw their font
// with no network.
import { expect, test, type Page } from '@playwright/test';
import { getKioskTitle } from '@shared/config/kioskLocations';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { appWindowErrors, launchKiosk, type Site } from './support/launch';
import {
  DONATION_STRINGS,
  type DonationLang,
} from '../../src/renderer/src/features/donation/i18n/donationStrings';

/** One site per layout that runs 기부 (제주: 유산본부 — its button set has the tile). */
const SITES_WITH_DONATION: Site[] = ['W003', 'W004', 'W005', 'W011', 'W015'];

const LANGS: DonationLang[] = ['ko', 'en', 'ja', 'zh', 'vi', 'th', 'ru', 'id'];
const entryTitle = (lang: DonationLang): string =>
  DONATION_STRINGS['Donation_Entry_Subtitle']![lang];
const ENTRY_TITLE_KO = entryTitle('ko');

/** Switch the kiosk language the way the home picker does (main broadcasts it). */
async function setLanguage(main: Page, lang: DonationLang): Promise<void> {
  await main.evaluate(async (l) => {
    await (
      window as unknown as { api: { language: { set(l: string): Promise<unknown> } } }
    ).api.language.set(l);
  }, lang);
  await main.waitForTimeout(300);
}

/**
 * Text that does not fit its box: elements with their own text whose content is
 * wider than the box (Review Focus 2). Horizontal scrollers are meant to scroll.
 */
async function overflowing(main: Page): Promise<string[]> {
  return main.evaluate(() => {
    const out: string[] = [];
    const root = document.querySelector('.donation-root')?.getBoundingClientRect();
    const left = root?.left ?? 0;
    const right = root?.right ?? window.innerWidth;
    for (const el of document.querySelectorAll<HTMLElement>('.donation-root *')) {
      if (!el.offsetParent) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
      if (!own) continue;
      const cs = getComputedStyle(el);
      if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') continue;
      const r = el.getBoundingClientRect();
      const wider = el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0;
      // Text running past the edge of what clips it (the screen, or a banner
      // with overflow hidden). A carousel slide parked wholly outside is waiting,
      // not cut.
      let clip = { left, right, top: -Infinity, bottom: Infinity };
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (getComputedStyle(p).overflowX !== 'visible') {
          const pr = p.getBoundingClientRect();
          clip = {
            left: Math.max(left, pr.left),
            right: Math.min(right, pr.right),
            top: getComputedStyle(p).overflowY === 'visible' ? -Infinity : pr.top,
            bottom: getComputedStyle(p).overflowY === 'visible' ? Infinity : pr.bottom,
          };
          break;
        }
      }
      const inside = r.left < clip.right && r.right > clip.left;
      const pastEdge =
        inside &&
        (r.right > clip.right + 1 ||
          r.left < clip.left - 1 ||
          (r.top < clip.bottom &&
            r.bottom > clip.top &&
            (r.top < clip.top - 1 || r.bottom > clip.bottom + 1)));
      if (wider || pastEdge)
        out.push(`${el.className || el.tagName}: ${el.innerText.slice(0, 40)}`);
    }
    return out;
  });
}

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi();
});
test.afterAll(async () => api.close());

const shown = (page: Page, text: string | RegExp) =>
  page.getByText(text).locator('visible=true').first();

/** The 기부 home tile, whatever the language (its label comes from the sheet). */
async function openDonationTile(main: Page): Promise<void> {
  await main
    .getByRole('button', { name: /^(기부|Donat|寄付|捐|Quyên|บริจาค|Пожертв|Благотвор|Donasi)/ })
    .locator('visible=true')
    .first()
    .click();
  await expect(main.locator('.donation-root')).toBeVisible();
}

async function openDonation(main: Page): Promise<void> {
  await main.getByRole('button', { name: /^기부/ }).locator('visible=true').first().click();
  await expect(main.locator('.donation-root')).toBeVisible();
}

async function donationHome(main: Page): Promise<void> {
  const home = DONATION_STRINGS['Donation_Common_Home']!;
  await main
    .locator('.donation-root')
    .getByRole('button', {
      name: new RegExp(
        `^(${Object.values(home)
          .filter((v) => v !== home.screen)
          .join('|')})$`,
      ),
    })
    .first()
    .click();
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
      // The header carries the layout header's English site title (INSADONG, OSAEK MARKET, …).
      await expect(main.locator('.app-header__location')).toHaveText(getKioskTitle(site));
      await main.screenshot({ path: testInfo.outputPath(`${site}-entry.png`) });
      await donationHome(main);

      // English, chosen at home, is the donation screens' language too (D5).
      await setLanguage(main, 'en');
      await openDonationTile(main);
      await expect(shown(main, entryTitle('en'))).toBeVisible();

      await donationHome(main);
      // Home again, with the language the visitor picked.
      await expect(
        main.getByRole('button', { name: 'EN' }).or(main.getByText('EN')).first(),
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

// eslint-disable-next-line no-empty-pattern -- Playwright requires the fixture object pattern
// One app run per language: a single run of all eight slowed to a crawl on some
// Windows CI runners (clicks of ~10 s each) and ran out of time.
for (const lang of LANGS) {
  // eslint-disable-next-line no-empty-pattern -- Playwright requires the fixture object pattern
  test(`fits in ${lang}`, async ({}, testInfo) => {
    test.setTimeout(120_000);
    const kiosk = await launchKiosk({ site: 'W003', apiBase: api.url });
    try {
      const { main } = kiosk;
      const found: string[] = [];
      const check = async (screen: string) => {
        const cut = await overflowing(main);
        for (const o of cut) found.push(`${lang} ${screen} · ${o}`);
        // Pictures only of what failed: full-size shots are slow on Windows.
        if (cut.length)
          await main.screenshot({ path: testInfo.outputPath(`${lang}-${screen}.png`) });
      };
      await setLanguage(main, lang);
      await main.locator('[data-tile], button').locator('visible=true').first().waitFor();
      await openDonationTile(main);
      await expect(shown(main, entryTitle(lang))).toBeVisible();
      await check('entry');

      const school = DONATION_STRINGS['Donation_Entry_SchoolLabel']![lang];
      await main.locator('.donation-root button').filter({ hasText: school }).first().click();
      await main.locator('.school-chip').first().waitFor();
      await check('school-list');

      await main.locator('.school-chip').first().click();
      await expect(shown(main, '경복')).toBeVisible();
      await check('school-detail');
      expect(found).toEqual([]);
    } finally {
      await kiosk.close();
    }
  });
}
