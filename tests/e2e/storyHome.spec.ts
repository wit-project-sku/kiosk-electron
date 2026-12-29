// 오늘의 사연 메인 화면 시험 (롯데, stage builds): what the tile opens, and the two ways out of it.
// stories.spec.ts covers the production build, where the tile still opens the list.
import { expect, test } from '@playwright/test';
import { startFakeApi } from './support/fake-api';
import { launchKiosk, type Site } from './support/launch';

for (const site of ['W012', 'W013', 'W014'] as const satisfies readonly Site[]) {
  test(`${site} 오늘의 사연 opens the test home on a stage build`, async () => {
    const api = await startFakeApi();
    const kiosk = await launchKiosk({
      site,
      apiBase: api.url,
      env: { KIOSK_E2E_STAGE: '1' },
    });
    const { main } = kiosk;
    const button = (name: string | RegExp) =>
      main.getByRole('button', { name, exact: true }).locator('visible=true').first();
    const title = main.getByText('당신의 이야기가 여기서 방송돼요', { exact: true });
    try {
      await button(/오늘의 사연/).click();
      await expect(title).toBeVisible();
      if (process.env['SHOTS']) {
        await main.waitForTimeout(800);
        await main.screenshot({ path: `${process.env['SHOTS']}/${site}.png` });
      }
      await button('홈').click();
      await expect(title).toBeHidden();

      await button(/오늘의 사연/).click();
      await button('사연 목록 ›').click();
      await expect(title).toBeHidden();
      await expect(main.getByText('앱으로 사연 보내기', { exact: true })).toBeVisible();
    } finally {
      await kiosk.close();
      await api.close();
    }
  });
}
