// The office test kiosk (W007) shows any site's app but stays kiosk 7 to the server:
// content follows the preview site, crash reports carry the identity.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { killHard, launchKiosk, removeDir } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi();
});
test.afterAll(async () => api.close());

test('W007 previewing 오색 loads 오색 content and reports crashes as kiosk 7', async () => {
  const before = api.requests.length;
  const first = await launchKiosk({
    site: 'W007',
    kioskConfig: { previewSite: 'W004' },
    apiBase: api.url,
    keepUserData: true,
  });
  const userData = first.userData;
  try {
    // 오색's home: its own tiles, and 오색 content requested from the server.
    await expect(first.main.getByRole('button', { name: /정이.*뭐먹지/ }).first()).toBeVisible();
    await expect
      .poll(() => api.requests.slice(before).map((r) => r.key))
      .toContain('GET /api/shops/v2?region=OSAEK');

    await first.main.waitForTimeout(1_500);
    killHard(first.app);
    await first.app.waitForEvent('close', { timeout: 10_000 }).catch(() => undefined);

    const second = await launchKiosk({
      site: 'W007',
      kioskConfig: { previewSite: 'W004' },
      apiBase: api.url,
      userData,
      keepUserData: true,
    });
    const reports = () =>
      api.requests.filter((r) => r.method === 'POST' && r.url.endsWith('/crash-reports'));
    await expect.poll(() => reports().length, { timeout: 20_000 }).toBeGreaterThan(0);
    const last = reports().at(-1);
    expect(last?.url).toBe('/api/kiosks/7/crash-reports');
    expect(last?.body).toMatchObject({ kind: 'ABNORMAL_EXIT', kioskCode: 'W007' });
    await second.close();
  } finally {
    removeDir(userData);
  }
});

test('a test rig still provisioned as W200 moves itself to W007 once (2026-11-30 renumber)', async () => {
  const before = api.requests.length;
  const kiosk = await launchKiosk({
    site: 'W007',
    // What the office PC has stored today: the old identity, the older flags, not the new one.
    kioskConfig: { kioskId: 'W200', previewSite: 'W004', testRigIdShift202611: undefined },
    apiBase: api.url,
    keepUserData: true,
  });
  try {
    await expect(kiosk.main.getByRole('button', { name: /정이.*뭐먹지/ }).first()).toBeVisible();
    const stored = JSON.parse(readFileSync(join(kiosk.userData, 'kiosk-config.json'), 'utf8'));
    expect(stored).toMatchObject({
      kioskId: 'W007',
      previewSite: 'W004',
      testRigIdShift202611: true,
    });
    // Nothing goes out as kiosk 200 any more.
    expect(
      api.requests.slice(before).some((r) => /\/kiosks\/200\b|kioskId=200\b/.test(r.url)),
    ).toBe(false);
    await kiosk.close();
  } finally {
    removeDir(kiosk.userData);
  }
});
