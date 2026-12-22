// 실시간 가상 피팅 (lab only) across both windows, with TRYITON_MOCK=1: no AI, no network, no credits.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { appWindowErrors, findWindow, launchKiosk } from './support/launch';

let api: FakeApi;
let outfits: Server;
let env: Record<string, string>;
let dir: string;
let args: string[];

/**
 * A short portrait video for Chromium's fake camera. Its built-in one opens at 2×2
 * with no size asked for (useKioskCamera asks for none), and its capture process
 * then crashes now and again, which reads as "no camera".
 */
function writePortraitVideo(file: string): void {
  const [w, h] = [540, 960];
  const luma = Buffer.alloc(w * h);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) luma[y * w + x] = 60 + ((x + y) >> 3) % 140;
  const frame = Buffer.concat([Buffer.from('FRAME\n'), luma, Buffer.alloc((w * h) / 4, 110), Buffer.alloc((w * h) / 4, 150)]);
  writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${w} H${h} F10:1 Ip A1:1 C420\n`), frame, frame, frame]));
}

/** The recorded catalogue is trimmed to 20 rows and lacks most of the try-on's outfits. */
const OUTFITS = [
  ['1.5', '다홍 한복'],
  ['3.7', '청색 두루마기'],
  ['10.6-M', '태권도복(남)'],
] as const;

test.beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'tryon-e2e-'));
  writePortraitVideo(join(dir, 'camera.y4m'));
  args = [`--use-file-for-fake-video-capture=${join(dir, 'camera.y4m')}`];
  api = await startFakeApi({ mode: 'replay' });
  const content = OUTFITS.map(([outfitCode, labelKr], i) => ({
    id: i + 1,
    outfitCode,
    labelKr,
    name: labelKr,
    categoryName: 'hanbok',
    imageUrl: `${api.url}/img/${outfitCode}.png`,
    status: 'ACTIVE',
    kioskIds: [8, 9, 10],
  }));
  outfits = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ success: true, code: 200, data: { content, totalPages: 1, last: true } }));
  });
  await new Promise<void>((resolve) => outfits.listen(0, '127.0.0.1', resolve));
  env = {
    OUTFITS_API_URL: `http://127.0.0.1:${(outfits.address() as AddressInfo).port}/outfits`,
    TRYITON_API_KEY: '',
  };
});
test.afterAll(async () => {
  outfits.close();
  await api.close();
  rmSync(dir, { recursive: true, force: true });
});

// eslint-disable-next-line no-empty-pattern -- Playwright requires the fixture object pattern
test('notice → outfit → live → switch → picture → result, and home stops it', async ({}, testInfo) => {
  test.setTimeout(120_000);
  const kiosk = await launchKiosk({
    site: 'W009',
    apiBase: api.url,
    displayWindow: true,
    args,
    env: { ...env, TRYITON_MOCK: '1' },
  });
  try {
    const { main } = kiosk;
    const display = await findWindow(kiosk.app, 'display.html');
    const shot = async (name: string): Promise<void> => {
      await main.screenshot({ path: testInfo.outputPath(`${name}-touch.png`) });
      await display.screenshot({ path: testInfo.outputPath(`${name}-display.png`) });
    };
    const phase = (name: string) => display.locator(`[data-phase="${name}"]`);
    const button = (name: string) => main.getByRole('button', { name, exact: true });

    await main.getByRole('button', { name: '실시간 가상 피팅' }).waitFor();
    await shot('0-home');
    await main.getByRole('button', { name: '실시간 가상 피팅' }).click();

    // Nothing on the big screen before the visitor agrees and starts.
    await expect(main.getByText('카메라 사용 안내')).toBeVisible();
    await shot('1-notice');
    await expect(display.locator('[data-phase]')).toHaveCount(0);
    await button('동의하고 시작하기').click();

    await expect(button('큰 화면에서 입어 보기')).toBeDisabled();
    await button('다홍 한복').click();
    await shot('2-pick');
    await button('큰 화면에서 입어 보기').click();

    await expect(phase('live')).toBeVisible({ timeout: 30_000 });
    await button('청색 두루마기').click();
    await expect(button('청색 두루마기')).toHaveAttribute('aria-pressed', 'true');
    await shot('3-live');

    await button('사진 찍기').click();
    await expect(phase('countdown')).toBeVisible();
    await shot('4-countdown');
    await expect(phase('generating')).toBeVisible();
    await shot('5-generating');
    await expect(phase('result')).toBeVisible();
    await expect(main.getByText('사진이 완성됐어요')).toBeVisible();
    await shot('6-result');

    await main.getByRole('button', { name: '홈' }).first().click();
    await expect(display.locator('[data-phase]')).toHaveCount(0);
    expect(appWindowErrors(kiosk.errors)).toEqual([]);
  } finally {
    await kiosk.close();
  }
});

test('without a key it says so and never opens the camera', async () => {
  const kiosk = await launchKiosk({
    site: 'W009',
    apiBase: api.url,
    displayWindow: true,
    args,
    env: { ...env, TRYITON_MOCK: '' },
  });
  try {
    const { main } = kiosk;
    const display = await findWindow(kiosk.app, 'display.html');
    await main.getByRole('button', { name: '실시간 가상 피팅' }).click();
    await main.getByRole('button', { name: '동의하고 시작하기' }).click();
    await main.getByRole('button', { name: '다홍 한복', exact: true }).click();
    await main.getByRole('button', { name: '큰 화면에서 입어 보기' }).click();
    await expect(main.getByText('TryItOn 키가 없어요', { exact: false })).toBeVisible();
    await expect(main.getByRole('button', { name: '사진만 찍기' })).toHaveCount(0);
    await expect(display.locator('video[autoplay]:not([hidden])')).toHaveCount(0);
  } finally {
    await kiosk.close();
  }
});
