// Re-record the fake backend's fixtures from stage. Not part of the normal run:
//   npm run test:e2e:record   (playwright.record.config.ts sets RECORD=1)
// Each site boots against a recording proxy; every GET it makes (plus read-only course
// POSTs) is saved trimmed to tests/e2e/fixtures/api. Writes are answered locally and
// never reach stage. Review the diff before committing — the repo is public.
import { test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { SITES, launchKiosk } from './support/launch';
import { waitForQuiet } from './support/wait';

const UPSTREAM = process.env['RECORD_UPSTREAM'] ?? 'https://api-stage-v3.witmarket.net';

test.describe('record fixtures', () => {
  test.skip(
    !process.env['RECORD'],
    'run `npm run test:e2e:record` to re-record fixtures from stage',
  );

  let api: FakeApi;
  test.beforeAll(async () => {
    api = await startFakeApi({ mode: 'record', upstream: UPSTREAM });
  });
  test.afterAll(async () => api.close());

  for (const site of SITES) {
    test(`record ${site}`, async () => {
      const kiosk = await launchKiosk({ site, apiBase: api.url });
      try {
        await waitForQuiet(api, 6_000, 60_000);
      } finally {
        await kiosk.close();
      }
    });
  }

  // 기부 (DONATION_NATIVE): the screens ask for data only once opened, so walk the
  // school journey the donation e2e takes — list, one school's detail, the wall.
  test('record donation W003', async () => {
    const kiosk = await launchKiosk({ site: 'W003', apiBase: api.url });
    try {
      const { main } = kiosk;
      await main.getByRole('button', { name: /^기부/ }).locator('visible=true').first().click();
      await main.locator('.donation-root .entry-card, .donation-root button').first().waitFor();
      await main.getByRole('button', { name: /교복/ }).locator('visible=true').first().click();
      await main.locator('.school-chip').first().waitFor({ timeout: 30_000 });
      await waitForQuiet(api, 3_000, 30_000);
      await main.locator('.school-chip').first().click();
      await waitForQuiet(api, 3_000, 30_000);
    } finally {
      await kiosk.close();
    }
  });
});
