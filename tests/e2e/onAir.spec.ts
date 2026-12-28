// 롯데 On Air 시험 모드: three quick taps on 홈, the count, the scenes on the content display and the
// hearts of 고백 타임 — and none of it on a production build.
import { expect, test, type Page } from '@playwright/test';
import { startFakeApi } from './support/fake-api';
import { appWindowErrors, findWindow, launchKiosk } from './support/launch';

async function tapHomeThreeTimes(main: Page): Promise<void> {
  const home = main
    .getByRole('button', { name: '홈', exact: true })
    .locator('visible=true')
    .first();
  await expect(home).toBeVisible();
  // One script, so a slow runner cannot stretch the gaps between taps.
  await home.evaluate((el: HTMLElement) => {
    for (let i = 0; i < 3; i++) el.click();
  });
}

test('W012 On Air test: count, scenes and hearts', async () => {
  const api = await startFakeApi();
  const kiosk = await launchKiosk({
    site: 'W012',
    apiBase: api.url,
    displayWindow: true,
    env: { KIOSK_E2E_STAGE: '1' },
  });
  try {
    const { main } = kiosk;
    const display = await findWindow(kiosk.app, 'display.html');
    const notice = main.getByRole('button', { name: /이용 가능해요/ });

    // Three taps open it, three more leave it.
    await tapHomeThreeTimes(main);
    await expect(notice).toBeVisible();
    await tapHomeThreeTimes(main);
    await expect(notice).toBeHidden();

    // Leaving the home ends it.
    await tapHomeThreeTimes(main);
    await expect(notice).toBeVisible();
    await main.getByRole('button', { name: '언어선택' }).first().click();
    await main.getByRole('button', { name: '홈', exact: true }).first().click();
    await expect(notice).toBeHidden();

    // So does ♿, whose home is laid out differently.
    await tapHomeThreeTimes(main);
    await expect(notice).toBeVisible();
    const lowMode = main
      .getByRole('button', { name: /베리어프리|저상 화면/ })
      .locator('visible=true');
    await lowMode.first().click();
    await expect(notice).toBeHidden();
    await lowMode.first().click();

    await tapHomeThreeTimes(main);
    await notice.click();
    await expect(main.getByRole('timer')).toBeVisible();

    // The scenes can be chosen while the count is still running.
    for (const [name, text] of [
      ['축하 사연 1', '정말 로맨틱한 말씀이에요!'],
      ['축하 사연 2', '멋있어요^^'],
      ['축하 사연 3', '인사'],
    ] as const) {
      await display.getByRole('button', { name }).click();
      await expect(display.getByText(text, { exact: true })).toBeVisible();
      await display.getByRole('button', { name: '화면 선택으로' }).click();
    }
    await display.getByRole('button', { name: '고백 타임' }).click();
    const heart = display.getByRole('button', { name: '마음 전하기' });
    await heart.click();
    await expect(display.locator('[data-heart-burst="1"]')).toBeAttached();
    await heart.click();
    await expect(display.locator('[data-heart-burst="2"]')).toBeAttached();
    // Both bursts clear themselves away.
    await expect(display.locator('[data-heart-burst]')).toHaveCount(0, { timeout: 15_000 });

    // The touch screen is the remote once it is ON AIR.
    await expect(main.getByText('오늘의 사연이 시작됩니다')).toBeVisible({ timeout: 15_000 });
    await main.getByRole('button', { name: '하트 누르기' }).click();
    await expect(display.locator('[data-heart-burst="1"]')).toBeAttached();
    await main.getByRole('button', { name: '방송 종료' }).click();
    await expect(notice).toBeHidden();
    await expect(heart).toBeHidden();
    expect(appWindowErrors(kiosk.errors)).toEqual([]);
  } finally {
    await kiosk.close();
    await api.close();
  }
});

test('W012 on a production build: three taps on 홈 do nothing', async () => {
  const api = await startFakeApi();
  const kiosk = await launchKiosk({ site: 'W012', apiBase: api.url });
  try {
    await tapHomeThreeTimes(kiosk.main);
    await kiosk.main.waitForTimeout(1_000);
    await expect(kiosk.main.getByRole('button', { name: /이용 가능해요/ })).toBeHidden();
  } finally {
    await kiosk.close();
    await api.close();
  }
});
