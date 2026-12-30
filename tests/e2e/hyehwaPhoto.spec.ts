// 혜화's 위드마켓 and AR photo: the screens the other sites have, in 혜화's colours.
import { expect, test } from '@playwright/test';
import { IpcEvents } from '../../src/shared/ipc/channels';
import { startFakeApi, type FakeApi } from './support/fake-api';
import { launchKiosk, type LaunchedKiosk } from './support/launch';

/** #00584E, 혜화's main colour. */
const GREEN = 'rgb(0, 88, 78)';

let api: FakeApi;
test.beforeAll(async () => {
  api = await startFakeApi({ mode: 'replay' });
});
test.afterAll(async () => api.close());

/** Put the photo flow on a phase, as main would after a capture. */
const toPhase = async ({ app, main }: LaunchedKiosk, phase: string): Promise<void> => {
  const state = await main.evaluate(async () => {
    const { api: bridge } = window as unknown as {
      api: { photo: { getWorkflow(): Promise<{ value?: object }> } };
    };
    return (await bridge.photo.getWorkflow()).value;
  });
  await app.evaluate(
    ({ BrowserWindow }, [channel, next]) => {
      for (const window of BrowserWindow.getAllWindows()) window.webContents.send(channel, next);
    },
    [IpcEvents.PhotoWorkflowChanged, { ...state, phase, resultFileName: 'e2e.png' }] as const,
  );
};

test('W015 위드마켓 opens the store in the 혜화 page', async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  const { main } = kiosk;
  try {
    const store = main.locator('webview[src*="witmarket.net"]');
    // Kept warm behind the home, at no size.
    await expect(store).toHaveCount(1);
    await main
      .getByRole('button', { name: /위드마켓/ })
      .locator('visible=true')
      .first()
      .click();
    await expect(main.getByRole('heading', { name: '위드마켓' })).toBeVisible();
    await expect(store).toBeVisible();
    await main.screenshot({ path: test.info().outputPath('market.png') });
    await main
      .getByRole('button', { name: '뒤로', exact: true })
      .locator('visible=true')
      .first()
      .click();
    await expect(main.getByTestId('hyehwa-tile').first()).toBeVisible();
  } finally {
    await kiosk.close();
  }
});

test('W015 AR photo: its outfits, the capture popup, the game and the photo, in 혜화 green', async () => {
  const kiosk = await launchKiosk({ site: 'W015', apiBase: api.url });
  const { main } = kiosk;
  const button = (name: string | RegExp) =>
    main.getByRole('button', { name }).locator('visible=true').first();
  const colour = (part: string) =>
    main
      .locator(`[class*="${part}"]`)
      .locator('visible=true')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  const shot = (name: string) =>
    main.screenshot({ path: test.info().outputPath(`photo-${name}.png`) });
  try {
    await button(/한복 촬영/).click();
    await expect(
      main.getByText('HYEHWA', { exact: true }).locator('visible=true').first(),
    ).toBeVisible();
    // The recorded catalogue: 한복 first, with no rows kept; 직업 and 글로벌 have some.
    await expect(button('한복')).toBeVisible();
    await button('글로벌').click();
    await expect(main.getByText('치파오')).toBeVisible();
    expect(await colour('_catActive_')).toBe(GREEN);
    await main.locator('button[class*="_outfit_"]').first().click();
    await expect(button(/혼자/)).toBeEnabled();
    // 같이찍기 waits for 혜화's own mascot.
    await expect(
      main.getByRole('button', { name: /사진촬영/ }).locator('visible=true'),
    ).toHaveCount(1);
    // No row name (Photo_…) and nothing of 인사동's shows through.
    await expect(main.getByText(/Photo_|INSADONG|'인사'/)).toHaveCount(0);
    await shot('outfit');

    // 한복설명 is spoken by 혜화's mascot, not 인사동's.
    await main.locator('button[class*="guideInfo"]').click();
    await expect(main.getByText(/저 혜화가 한복을 입은/)).toBeVisible();
    await expect(main.getByText(/저 인사가/)).toHaveCount(0);
    await shot('hanbok-info');
    await button('뒤로').click();

    await toPhase(kiosk, 'countdown');
    await expect(main.getByText(/왼쪽 화면을 먼저 보시고/)).toBeVisible();
    expect(await colour('_popup_')).toBe(GREEN);
    await shot('capture');

    await toPhase(kiosk, 'generating');
    await expect(main.getByText('잠시만 기다려주세요!')).toBeVisible();
    await shot('game');

    await toPhase(kiosk, 'result');
    await button('저장하기').click();
    await expect(main.getByText('완성된 사진을 휴대폰에 저장해 보세요')).toBeVisible();
    // 인사동's goods shop is not offered here.
    await expect(main.getByText('굿즈제작')).toHaveCount(0);
    await shot('result');
    await button('뒤로').click();
    await expect(main.getByTestId('hyehwa-tile').first()).toBeVisible();
  } finally {
    await kiosk.close();
  }
});
