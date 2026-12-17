// 오색시장's 뭐하지: what it adds to the shared course screens (인사동's are in hyehwa.spec).
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk } from './support/launch';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

const asked = () => api.requests.filter((r) => r.key === 'POST /api/courses/recommend');
const lastAsked = () => JSON.stringify(asked().at(-1)?.body).replace(/\\/g, '');

test('W004 뭐하지 asks the 이동수단, asks a 추천코스 again, and starts 커스텀 clean', async () => {
  const kiosk = await launchKiosk({ site: 'W004', apiBase: api.url });
  const { main } = kiosk;
  const button = (name: string | RegExp) =>
    main.getByRole('button', { name }).locator('visible=true').first();
  const picked = main.locator('[class*="joyChipBadge"]');
  const refresh = main.getByRole('button', { name: '코스 다시 추천받기' });
  try {
    await button(/(뭐|모)하지/).click();
    await button(/맛집·감성/).click();
    await button('대중교통').click();
    await button('코스 추천받기').click();
    await expect(main.locator('[role="tab"]')).toHaveText(['실시간 코스', '일반 코스']);
    expect(lastAsked()).toContain('"transport":"TRANSIT"');
    // A 관광명소 category: no 즐길 거리 tile, and still sent.
    expect(lastAsked()).toContain('3-문화/예술');

    const before = asked().length;
    await refresh.click();
    await expect.poll(() => asked().length).toBe(before + 1);

    await button('뒤로').click();
    await button('뒤로').click();
    await button(/나만의 코스/).click();
    await expect(picked).toHaveCount(0);
    await button('한식').click();
    await button('코스 추천받기').click();
    await expect(main.locator('[role="tab"]').first()).toBeVisible();
    expect(lastAsked()).toContain('"interests":["2-한식"]');
    await expect(refresh).toHaveCount(0);
  } finally {
    await kiosk.close();
  }
});

test('W004 뭐하지 in ♿ asks on two pages and steps back through them', async () => {
  const kiosk = await launchKiosk({ site: 'W004', apiBase: api.url });
  const { main } = kiosk;
  const button = (name: string | RegExp) =>
    main.getByRole('button', { name }).locator('visible=true').first();
  try {
    await button(/저상 화면|베리어프리 모드/).click();
    await button(/(뭐|모)하지/).click();
    await button(/나만의 코스/).click();
    await expect(button('한식')).toHaveCount(0);
    await button('다음으로').click();
    await button('한식').click();
    await expect(button('도보')).toHaveCount(0);

    await button('코스 추천받기').click();
    await expect(main.locator('[role="tab"]').first()).toBeVisible();
    // Back on the page the picks were made on, then the questions, then the cards.
    await button('뒤로').click();
    await expect(main.locator('[class*="joyChipBadge"]')).toHaveText('1');
    await button('뒤로').click();
    await expect(button('도보')).toBeVisible();
    await button('뒤로').click();
    await expect(button(/나만의 코스/)).toBeVisible();
  } finally {
    await kiosk.close();
  }
});
