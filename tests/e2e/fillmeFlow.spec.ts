// FillMe (layouts/fillme): the one flow in each venue's frame, from the home button to the result.
// The analysis and QR answers are stubbed in the page — nothing reaches FillMe's server.
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { appWindowErrors, launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

const CAPTURE_TIMEOUT_MS = 90_000;

/** One kiosk per venue that draws the flow, with the name its header shows. */
const VENUES = [
  { site: 'W009', name: 'JEJU' },
  { site: 'W012', name: 'LOTTE WORLD MALL' },
  { site: 'W015', name: 'HYEHWA' },
] as const;

for (const { site, name: venueName } of VENUES)
  // eslint-disable-next-line no-empty-pattern -- Playwright requires the fixture object pattern
  test(`${site} FillMe runs from the home button to the result`, async ({}, testInfo) => {
    test.setTimeout(180_000);
    const kiosk = await launchKiosk({ site, apiBase: api.url });
    const shot = (name: string) =>
      kiosk.main.screenshot({ path: testInfo.outputPath(`${site}-fillme-${name}.png`) });
    try {
      const { main } = kiosk;
      await main.evaluate(() => {
        const label = 'Arducam_16MP (e2e fake)';
        const md = navigator.mediaDevices;
        const enumerate = md.enumerateDevices.bind(md);
        md.enumerateDevices = async () =>
          (await enumerate()).map((d) =>
            d.kind === 'videoinput'
              ? ({
                  deviceId: d.deviceId,
                  groupId: d.groupId,
                  kind: d.kind,
                  label,
                } as MediaDeviceInfo)
              : d,
          );
        Object.defineProperty(MediaStreamTrack.prototype, 'label', { get: () => label });

        const json = (body: unknown) =>
          new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
        const realFetch = window.fetch.bind(window);
        window.fetch = async (input, init) => {
          const url = String(input instanceof Request ? input.url : input);
          if (url.includes('/api/analysis/guest'))
            return json({
              results: {
                healthScore: 82,
                content: '전반적으로 양호합니다.',
                checkDate: '2026-12-16T03:00:00Z',
                healthStatusDetails: [{ id: 1, issue: '피로감', title: '휴식이 필요해요' }],
              },
            });
          if (url.includes('/api/fillme/shares'))
            return json({
              success: true,
              data: { shareUrl: 'https://example.com/s/1', expiresAt: '2026-12-17T00:00:00Z' },
            });
          return realFetch(input, init);
        };
      });

      const homeButton = main.getByRole('button', { name: '스마트 헬스케어' }).first();
      await homeButton.click();
      await expect(main.getByRole('heading', { name: 'AI 손톱 건강 분석' }).first()).toBeVisible();
      await expect(main.getByText(venueName, { exact: true }).first()).toBeVisible();
      // A key name on screen means a missing sheet row.
      await expect(main.getByText(/Fillme_/)).toHaveCount(0);
      await shot('intro');

      const lowReach = main
        .getByRole('button', { name: /저상 화면|낮은 화면|베리어프리|배리어프리/ })
        .first();
      await lowReach.click();
      await expect(
        main
          .getByText(/지금은 [베배]리어프리 모드입니다\./)
          .locator('visible=true')
          .first(),
      ).toBeVisible();
      await shot('intro-low');
      await lowReach.click();

      await main.getByRole('button', { name: '시작하기' }).click();
      await expect(main.getByTestId('fillme-cam')).toHaveAttribute('data-phase', 'prepare', {
        timeout: 20_000,
      });
      await shot('capture');

      // Both hands go through the no-hand fallback, then the info step opens.
      const age = main.getByRole('button', { name: /나이.*입력/ });
      await expect(age).toBeVisible({ timeout: CAPTURE_TIMEOUT_MS });
      await age.click();
      for (const value of ['30', '170', '60']) {
        for (const digit of value) await main.locator(`button[data-vk-digit="${digit}"]`).click();
        await main.getByRole('button', { name: /다음 칸으로|입력 마치기/ }).click();
      }
      await main.getByRole('button', { name: '남자' }).click();
      await main.getByText('정보 수집을 동의합니다', { exact: false }).click();
      await expect(main.getByText(/Fillme_/)).toHaveCount(0);
      await shot('info');

      // ♿ drops the page under the banner; the policy sheet still ends on the screen.
      await lowReach.click();
      await shot('info-low');
      await main.getByRole('link').click();
      const sheet = await main.getByRole('dialog').boundingBox();
      const screen = await main.locator('#root').boundingBox();
      await shot('policy-low');
      expect(sheet!.y + sheet!.height).toBeLessThanOrEqual(screen!.y + screen!.height + 1);
      await main.getByRole('dialog').getByRole('button').last().click();
      await lowReach.click();
      await main.getByRole('button', { name: '다음으로' }).click();

      await expect(main.getByText('피로감').first()).toBeVisible({ timeout: 20_000 });
      await expect(main.getByText(/Fillme_/)).toHaveCount(0);
      await main.waitForTimeout(1_500);
      await shot('result');
      // ♿: the 저장하기 · 처음으로 row under the result stays on the screen.
      await lowReach.click();
      await shot('result-low');
      const bottoms = await main
        .locator('[data-lang] button')
        .locator('visible=true')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().bottom));
      const foot = await main.locator('#root').boundingBox();
      expect(Math.max(...bottoms)).toBeLessThanOrEqual(foot!.y + foot!.height + 1);
      await lowReach.click();

      await main.getByRole('button', { name: '홈', exact: true }).first().click();
      await expect(homeButton).toBeVisible();
      expect(appWindowErrors(kiosk.errors)).toEqual([]);
    } finally {
      await kiosk.close();
    }
  });
