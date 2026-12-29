// When the composite arrives, how long the visitor still waits for it.
//   kdh test build — shown at once, spinner without a number
//   every other build — held to 60 s, with the 60 → 0 count
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test, type Page } from '@playwright/test';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { findWindow, launchKiosk, type LaunchedKiosk } from './support/launch';

/** Any bytes do as the "composite": the app only stores them. */
const IMAGE = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff, 0xd9,
]);
/** Long enough to look at the waiting screen, far short of the 60 s hold. */
const COMPOSITE_MS = 4_000;

let api: FakeApi;
let ar: Server;
let arUrl: string;
let kiosk: LaunchedKiosk | null = null;

test.beforeAll(async () => {
  api = await startFakeApi();
  ar = createServer((req, res) => {
    req.resume();
    req.on('end', () =>
      setTimeout(() => {
        res.writeHead(200, { 'content-type': 'image/jpeg' });
        res.end(IMAGE);
      }, COMPOSITE_MS),
    );
  });
  await new Promise<void>((resolve) => ar.listen(0, '127.0.0.1', resolve));
  arUrl = `http://127.0.0.1:${(ar.address() as AddressInfo).port}`;
});
test.afterEach(async () => {
  await kiosk?.close();
  kiosk = null;
});
test.afterAll(async () => {
  ar.close();
  await api.close();
});

async function launchAndShoot(channel: string): Promise<Page> {
  kiosk = await launchKiosk({
    site: 'W001',
    apiBase: api.url,
    displayWindow: true,
    env: {
      UPDATE_CHANNEL: channel,
      VITE_AR_PROCESS_IMAGE_API_URL: arUrl,
      VITE_AR_PROCESS_API_URL: arUrl,
    },
  });
  const display = await findWindow(kiosk.app, 'display.html');
  await kiosk.main.evaluate(async () => {
    type Reply = { value: { sessionId: string } };
    const { photo } = (
      window as unknown as { api: { photo: Record<string, (arg?: unknown) => Promise<Reply>> } }
    ).api;
    const { sessionId } = (await photo['startWorkflow']!()).value;
    const clothingKey = 'female|1.1';
    await photo['selectClothing']!(clothingKey);
    await photo['selectStyle']!('solo');
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 48;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    void photo['captureAndGenerate']!({ sessionId, dataUrl, clothingKey, styleKey: 'solo' });
  });
  return display;
}

const spinner = (display: Page) => display.locator('[class*="genSpinnerImg"]');
const count = (display: Page) => display.locator('[class*="genSpinnerNum"]');
const result = (display: Page) => display.getByAltText('Generated result');

test('kdh build: no count, and the photo is up as soon as it arrives', async () => {
  const display = await launchAndShoot('kdh');
  await expect(spinner(display)).toBeVisible();
  await expect(count(display)).toHaveCount(0);
  await expect(result(display)).toBeAttached({ timeout: COMPOSITE_MS + 10_000 });
});

test('other builds: the count runs and holds a photo that arrived early', async () => {
  const display = await launchAndShoot('beta');
  await expect(count(display)).toBeVisible();
  await display.waitForTimeout(COMPOSITE_MS + 6_000);
  await expect(count(display)).toBeVisible();
  await expect(result(display)).toHaveCount(0);
});
