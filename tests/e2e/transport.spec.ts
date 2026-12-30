// 교통안내 of 인사동 and 혜화: one page (TransportPanel), each with its own stations, map and car parks.
import { expect, test, type Locator } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

const CASES = [
  {
    site: 'W001',
    map: '인사동지도',
    subway: ['1호선 종각역', '3호선 안국역', '5호선 종로3가역'],
    bus: '7212, 1020',
    kiosks: true,
    lots: 0,
  },
  {
    site: 'W015',
    map: '혜화 지도',
    subway: [
      '혜화역 1번 출구',
      '혜화역 2번 출구 (마로니에공원)',
      '혜화역 3번 출구',
      '혜화역 4번 출구',
    ],
    bus: '3·4번 출구: 109, 273, 601',
    kiosks: false,
    lots: 5,
  },
] as const;

for (const { site, map, subway, bus, kiosks, lots } of CASES) {
  test(`${site} 교통안내 shows its transit, map and parking, in both modes`, async () => {
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const { main } = kiosk;
    const button = (name: string | RegExp): Locator =>
      main.getByRole('button', { name, exact: true }).locator('visible=true').first();
    const shot = (name: string) =>
      main.screenshot({ path: test.info().outputPath(`${site}-${name}.png`) });
    const drawn = (img: Locator) =>
      expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    try {
      await main
        .getByRole('button', { name: /교통안내/ })
        .locator('visible=true')
        .first()
        .click();
      for (const line of subway) await expect(main.getByText(line).first()).toBeVisible();
      await expect(main.getByText(bus)).toBeVisible();
      await shot('transit');

      await button(map).click();
      await drawn(main.locator('[class*="_areaMapWrap_"] img'));
      await expect(main.getByText('설치장소')).toHaveCount(kiosks ? 1 : 0);
      await shot('map');

      await button('주차장 안내').click();
      await expect(main.getByText('종로 Pick', { exact: true })).toBeVisible();
      await expect(main.getByText(/공영주차장 · 종로구|주차장 · 종로구/)).toHaveCount(lots);
      await shot('parking');

      // ♿: the tabs go to the foot, on screen, with the card above them.
      await main
        .getByRole('button', { name: '베리어프리 모드' })
        .locator('visible=true')
        .first()
        .click();
      const tab = await button('주차장 안내').evaluate((el) => el.getBoundingClientRect());
      const page = await main.evaluate(() => window.innerHeight);
      expect(tab.top).toBeGreaterThan(page * 0.85);
      expect(tab.bottom).toBeLessThanOrEqual(page);
      await shot('parking-low');
      await button(map).click();
      await shot('map-low');
      await main
        .getByRole('button', { name: '베리어프리 모드' })
        .locator('visible=true')
        .first()
        .click();

      await button('뒤로').click();
      await expect(main.getByText('종로 Pick', { exact: true })).toHaveCount(0);
    } finally {
      await kiosk.close();
    }
  });
}

test('W015 교통안내 has copy in every language', async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  const { main } = kiosk;
  const visible = (name: string | RegExp, exact = true): Locator =>
    main.getByRole('button', { name, exact }).locator('visible=true').first();
  try {
    for (const [language, tile] of [
      ['English', 'Transportation'],
      ['Русский', /Транспорт/],
    ] as const) {
      await visible('언어선택').click();
      await main.getByText(language, { exact: true }).first().click();
      await visible('홈').click();
      await visible(tile, false).click();
      const panel = main.locator('[class*="_results_"]').locator('visible=true').first();
      for (const tab of [0, 1, 2]) {
        await panel.locator('[class*="_tab_"]').nth(tab).click();
        await expect(panel).not.toContainText(/[가-힣]|Transport_/);
        await main.screenshot({ path: test.info().outputPath(`${language}-${tab}.png`) });
      }
      await visible('홈').click();
    }
  } finally {
    await kiosk.close();
  }
});
